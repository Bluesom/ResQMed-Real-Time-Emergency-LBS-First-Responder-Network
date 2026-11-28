# Welcome to your Expo app 👋

## Milestone 3: realtime facilities and offline search

- Facility search uses an RxJS pipeline with `debounceTime(250)`, `distinctUntilChanged`, and `switchMap`; its subscription is cleaned up when the screen/feed changes.
- Facility updates use Supabase Postgres Changes. Copy `.env.example` to `.env` and set the Supabase project URL and publishable/anon key. Never commit `.env` or a service-role key.
- The app listens to the public `facilities` table. Each record contains `id`, `name`, `type` (`hospital` or `ambulance`), `address`, `phone`, `latitude`, and `longitude`.
- Create the table and enable read-only access for public facility data in the Supabase SQL editor:

  ```sql
  create table public.facilities (
    id text primary key,
    name text not null,
    type text not null check (type in ('hospital', 'ambulance')),
    address text not null,
    phone text not null,
    latitude double precision not null check (latitude between -90 and 90),
    longitude double precision not null check (longitude between -180 and 180)
  );
  alter table public.facilities enable row level security;
  grant select on public.facilities to anon, authenticated;
  create policy "Public can read facility locations" on public.facilities
    for select to anon, authenticated using (true);
  alter publication supabase_realtime add table public.facilities;
  ```

- Do not add public insert/update/delete policies. The anon key is intended for client apps, but access must still be controlled by RLS. Do not store patient or medical-record data in this public table.
- Without Supabase configuration or while the connection is unavailable, the map uses bundled local facilities and shows an offline status.
- After changing `.env`, restart Expo with a cleared bundler cache so the public variables are picked up.

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
