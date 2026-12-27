import { useEffect, useMemo, useRef, useState } from "react";
import {
  BehaviorSubject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  switchMap,
} from "rxjs";

import { useResQMedStore } from "../store/useResQMedStore";
import type { EmergencyFacility } from "../types/emergency";

/**
 * Pencarian fasilitas reaktif berbasis RxJS (debounceTime, distinctUntilChanged, switchMap)
 * yang digabungkan dengan filter tipe fasilitas dari Zustand UDF store.
 */
export function useFacilitySearch(facilities: readonly EmergencyFacility[]) {
  const query = useResQMedStore((state) => state.searchQuery);
  const setQuery = useResQMedStore((state) => state.setSearchQuery);
  const typeFilter = useResQMedStore((state) => state.facilityTypeFilter);
  const setTypeFilter = useResQMedStore((state) => state.setFacilityTypeFilter);
  const [normalizedQuery, setNormalizedQuery] = useState(() =>
    query.trim().toLocaleLowerCase(),
  );
  const querySubjectRef = useRef<BehaviorSubject<string> | null>(null);

  useEffect(() => {
    const subject = new BehaviorSubject<string>(
      useResQMedStore.getState().searchQuery,
    );
    querySubjectRef.current = subject;

    const subscription = subject
      .pipe(
        map((value) => value.trim().toLocaleLowerCase()),
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((term) => of(term).pipe(catchError(() => of("")))),
      )
      .subscribe(setNormalizedQuery);

    return () => {
      subscription.unsubscribe();
      subject.complete();
      querySubjectRef.current = null;
    };
  }, []);

  useEffect(() => {
    querySubjectRef.current?.next(query);
  }, [query]);

  const filteredFacilities = useMemo<readonly EmergencyFacility[]>(() => {
    return facilities.filter((facility) => {
      if (typeFilter !== "all" && facility.type !== typeFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      return `${facility.name} ${facility.address} ${facility.type}`
        .toLocaleLowerCase()
        .includes(normalizedQuery);
    });
  }, [facilities, normalizedQuery, typeFilter]);

  return {
    query,
    setQuery,
    typeFilter,
    setTypeFilter,
    filteredFacilities,
  };
}
