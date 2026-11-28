import { useEffect, useMemo, useState } from "react";
import { catchError, debounceTime, distinctUntilChanged, map, of, startWith, Subject, switchMap } from "rxjs";
import type { EmergencyFacility } from "../types/emergency";

export function useFacilitySearch(facilities: readonly EmergencyFacility[]) {
  const [query, setQuery] = useState("");
  const [filteredFacilities, setFilteredFacilities] = useState<readonly EmergencyFacility[]>(facilities);
  const querySubject = useMemo(() => new Subject<string>(), []);

  useEffect(() => {
    const subscription = querySubject.pipe(
      startWith(query),
      map((value) => value.trim().toLocaleLowerCase()),
      debounceTime(250),
      distinctUntilChanged(),
      switchMap((normalizedQuery) => of(facilities.filter((facility) =>
        `${facility.name} ${facility.address} ${facility.type}`.toLocaleLowerCase().includes(normalizedQuery),
      )).pipe(catchError(() => of([] as EmergencyFacility[])))),
    ).subscribe(setFilteredFacilities);
    return () => subscription.unsubscribe();
  }, [facilities, query, querySubject]);

  useEffect(() => {
    querySubject.next(query);
  }, [query, querySubject]);

  return { query, setQuery, filteredFacilities };
}
