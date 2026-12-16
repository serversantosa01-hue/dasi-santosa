import React, { useEffect, useRef, useState } from 'react';
import type { RegionIds } from '../types/school';

interface WilayahItem {
  id: string;
  name: string;
}

interface WilayahCascadingSelectProps {
  value: RegionIds;
  onChange: (next: RegionIds) => void;
}

function findBestMatch(list: WilayahItem[], currentId: string, currentName: string): WilayahItem | undefined {
  const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, ' ');
  const target = norm(currentName || '');
  const byId = currentId ? list.find((item) => item.id === currentId) : undefined;
  if (byId && (!target || norm(byId.name) === target)) {
    return byId;
  }
  if (!target) return byId;
  return (
    list.find((item) => norm(item.name) === target) ||
    list.find((item) => norm(item.name).includes(target) || target.includes(norm(item.name))) ||
    byId
  );
}

export const WilayahCascadingSelect: React.FC<WilayahCascadingSelectProps> = ({
  value,
  onChange,
}) => {
  const [provinces, setProvinces] = useState<WilayahItem[]>([]);
  const [regencies, setRegencies] = useState<WilayahItem[]>([]);
  const [districts, setDistricts] = useState<WilayahItem[]>([]);
  const [villages, setVillages] = useState<WilayahItem[]>([]);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  valueRef.current = value;
  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;
    fetch('/api/wilayah/provinces')
      .then((r) => r.json())
      .then((list: WilayahItem[]) => {
        if (cancelled) return;
        const items = Array.isArray(list) ? list : [];
        setProvinces(items);
        const cur = valueRef.current;
        const match = findBestMatch(items, cur.provinceId, cur.provinceName);
        if (match && (match.id !== cur.provinceId || match.name !== cur.provinceName)) {
          onChangeRef.current({ ...cur, provinceId: match.id, provinceName: match.name });
        }
      })
      .catch(() => setProvinces([]));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!value.provinceId) {
      setRegencies([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/wilayah/regencies/${encodeURIComponent(value.provinceId)}`)
      .then((r) => r.json())
      .then((list: WilayahItem[]) => {
        if (cancelled) return;
        const items = Array.isArray(list) ? list : [];
        setRegencies(items);
        const cur = valueRef.current;
        const match = findBestMatch(items, cur.regencyId, cur.regencyName);
        if (match && (match.id !== cur.regencyId || match.name !== cur.regencyName)) {
          onChangeRef.current({ ...cur, regencyId: match.id, regencyName: match.name });
        }
      })
      .catch(() => setRegencies([]));
    return () => {
      cancelled = true;
    };
  }, [value.provinceId]);

  useEffect(() => {
    if (!value.regencyId) {
      setDistricts([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/wilayah/districts/${encodeURIComponent(value.regencyId)}`)
      .then((r) => r.json())
      .then((list: WilayahItem[]) => {
        if (cancelled) return;
        const items = Array.isArray(list) ? list : [];
        setDistricts(items);
        const cur = valueRef.current;
        const match = findBestMatch(items, cur.districtId, cur.districtName);
        if (match && (match.id !== cur.districtId || match.name !== cur.districtName)) {
          onChangeRef.current({ ...cur, districtId: match.id, districtName: match.name });
        }
      })
      .catch(() => setDistricts([]));
    return () => {
      cancelled = true;
    };
  }, [value.regencyId]);

  useEffect(() => {
    if (!value.districtId) {
      setVillages([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/wilayah/villages/${encodeURIComponent(value.districtId)}`)
      .then((r) => r.json())
      .then((list: WilayahItem[]) => {
        if (cancelled) return;
        const items = Array.isArray(list) ? list : [];
        setVillages(items);
        const cur = valueRef.current;
        const match = findBestMatch(items, cur.villageId, cur.villageName);
        if (match && (match.id !== cur.villageId || match.name !== cur.villageName)) {
          onChangeRef.current({ ...cur, villageId: match.id, villageName: match.name });
        }
      })
      .catch(() => setVillages([]));
    return () => {
      cancelled = true;
    };
  }, [value.districtId]);

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
      <div>
        <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
          Provinsi
        </label>
        <select
          value={value.provinceId}
          onChange={(e) => {
            const selected = provinces.find((p) => p.id === e.target.value);
            onChange({
              provinceId: e.target.value,
              provinceName: selected?.name || '',
              regencyId: '',
              regencyName: '',
              districtId: '',
              districtName: '',
              villageId: '',
              villageName: '',
            });
          }}
          className={inputCls}
        >
          <option value="">-- Pilih Provinsi --</option>
          {provinces.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
          Kabupaten / Kota
        </label>
        <select
          value={value.regencyId}
          disabled={!value.provinceId}
          onChange={(e) => {
            const selected = regencies.find((r) => r.id === e.target.value);
            onChange({
              ...value,
              regencyId: e.target.value,
              regencyName: selected?.name || '',
              districtId: '',
              districtName: '',
              villageId: '',
              villageName: '',
            });
          }}
          className={inputCls}
        >
          <option value="">-- Pilih Kabupaten --</option>
          {regencies.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
          Kecamatan
        </label>
        <select
          value={value.districtId}
          disabled={!value.regencyId}
          onChange={(e) => {
            const selected = districts.find((d) => d.id === e.target.value);
            onChange({
              ...value,
              districtId: e.target.value,
              districtName: selected?.name || '',
              villageId: '',
              villageName: '',
            });
          }}
          className={inputCls}
        >
          <option value="">-- Pilih Kecamatan --</option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
          Desa / Kelurahan
        </label>
        <select
          value={value.villageId}
          disabled={!value.districtId}
          onChange={(e) => {
            const selected = villages.find((v) => v.id === e.target.value);
            onChange({
              ...value,
              villageId: e.target.value,
              villageName: selected?.name || '',
            });
          }}
          className={inputCls}
        >
          <option value="">-- Pilih Desa --</option>
          {villages.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
