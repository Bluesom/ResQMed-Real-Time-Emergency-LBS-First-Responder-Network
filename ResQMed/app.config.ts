import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();

  return {
    ...config,
    name: config.name ?? "ResQMed",
    slug: config.slug ?? "ResQMed",
    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        ...(androidMapsApiKey
          ? {
              googleMaps: {
                apiKey: androidMapsApiKey,
              },
            }
          : {}),
      },
    },
    extra: {
      ...config.extra,
      hasAndroidMapsApiKey: Boolean(androidMapsApiKey),
    },
  };
};
