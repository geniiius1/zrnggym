import React from 'react';
import { useAuth } from '../context/AuthContext';
import type { PlayerCheckin } from '../types';

export const WeightChart: React.FC<{ checkins: PlayerCheckin[]; targetWeight?: number | null }> = ({
  checkins,
  targetWeight,
}) => {
  const { lang } = useAuth();
  const isKu = lang === 'ku';
  const points = checkins.filter((c) => typeof c.weight_kg === 'number' && c.weight_kg !== null);

  if (points.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-2xl border border-dashed border-[#D8DFD6] text-xs font-medium text-[#7C8984] dark:border-white/10">
        {isKu ? 'بۆ بینینی گۆڕانکاری کێش، پشکنین تۆمار بکە' : 'Log weight check-ins to visualize progress trend'}
      </div>
    );
  }

  const weights = points.map((p) => p.weight_kg as number);
  if (targetWeight) weights.push(targetWeight);
  const minW = Math.floor(Math.min(...weights) - 2);
  const maxW = Math.ceil(Math.max(...weights) + 2);
  const span = Math.max(1, maxW - minW);

  const width = 560;
  const height = 190;
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (idx: number) =>
    points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
  const getY = (w: number) => padT + ((maxW - w) / span) * plotH;

  const polyPoints = points.map((p, i) => `${getX(i)},${getY(p.weight_kg as number)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${getX(0)},${padT + plotH} ` +
        points.map((p, i) => `L ${getX(i)},${getY(p.weight_kg as number)}`).join(' ') +
        ` L ${getX(points.length - 1)},${padT + plotH} Z`
      : '';

  return (
    <div className="w-full space-y-1.5">
      {targetWeight ? (
        <div className="flex items-center justify-end gap-1.5 text-[11px] font-semibold text-sky-700 dark:text-sky-400">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-sky-600 dark:border-sky-400" />
          <span>{isKu ? 'کێشی ئامانج:' : 'Target:'}</span>
          <span className="font-mono-num font-bold" dir="ltr">
            {targetWeight} kg
          </span>
        </div>
      ) : null}
      <div className="w-full overflow-x-auto" dir="ltr">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-48 w-full min-w-[360px]">
        <defs>
          <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f766e" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = maxW - t * span;
          const y = padT + t * plotH;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="currentColor" strokeOpacity="0.09" strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.5">
                {val.toFixed(0)}
              </text>
            </g>
          );
        })}

        {targetWeight ? (
          <g>
            <line
              x1={padL}
              y1={getY(targetWeight)}
              x2={width - padR}
              y2={getY(targetWeight)}
              stroke="#0284c7"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text x={width - padR} y={getY(targetWeight) - 5} textAnchor="end" fontSize="10" fill="#0284c7" fontWeight="700">
              {`${targetWeight} kg`}
            </text>
          </g>
        ) : null}

        {areaPath && <path d={areaPath} fill="url(#weightAreaGrad)" />}
        {points.length > 1 && (
          <polyline fill="none" stroke="#0f766e" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={polyPoints} />
        )}

        {points.map((p, i) => {
          const x = getX(i);
          const y = getY(p.weight_kg as number);
          return (
            <g key={p.id}>
              <circle cx={x} cy={y} r="4.5" fill="#0f766e" stroke="#ffffff" strokeWidth="2" />
              <text x={x} y={y - 9} textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
                {p.weight_kg}
              </text>
              <text x={x} y={height - 10} textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.55">
                {p.checkin_date.slice(5)}
              </text>
            </g>
          );
        })}
        </svg>
      </div>
    </div>
  );
};
