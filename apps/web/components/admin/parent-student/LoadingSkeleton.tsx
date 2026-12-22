'use client';

import React from 'react';

export const LoadingSkeleton: React.FC = () => {
  return (
    <div className="w-full bg-white rounded-2xl border border-[#EAE7F0] overflow-hidden shadow-2xs divide-y divide-[#EAE7F0] animate-pulse">
      {/* Table Header Skeleton */}
      <div className="bg-[#F7F6FA]/70 px-6 py-4 grid grid-cols-12 gap-4 items-center">
        <div className="col-span-3 h-3 bg-[#EAE7F0] rounded w-28" />
        <div className="col-span-3 h-3 bg-[#EAE7F0] rounded w-28" />
        <div className="col-span-2 h-3 bg-[#EAE7F0] rounded w-24" />
        <div className="col-span-2 h-3 bg-[#EAE7F0] rounded w-24" />
        <div className="col-span-1 h-3 bg-[#EAE7F0] rounded w-16" />
        <div className="col-span-1 h-3 bg-[#EAE7F0] rounded w-12 justify-self-end" />
      </div>

      {/* Rows Skeletons */}
      {[1, 2, 3, 4, 5].map((idx) => (
        <div key={idx} className="px-6 py-5 grid grid-cols-12 gap-4 items-center">
          {/* Parent Column */}
          <div className="col-span-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#EAE7F0] shrink-0" />
            <div className="flex flex-col gap-1.5 w-full">
              <div className="h-3.5 bg-[#EAE7F0] rounded w-32" />
              <div className="h-2.5 bg-[#EAE7F0] rounded w-20" />
            </div>
          </div>

          {/* Contact Column */}
          <div className="col-span-3 flex flex-col gap-1.5">
            <div className="h-3 bg-[#EAE7F0] rounded w-40" />
            <div className="h-2.5 bg-[#EAE7F0] rounded w-24" />
          </div>

          {/* Linked Student Column */}
          <div className="col-span-2 flex items-center gap-2">
            <div className="h-7 bg-[#EAE7F0] rounded-lg w-32" />
          </div>

          {/* Academic Group Column */}
          <div className="col-span-2 flex flex-col gap-1">
            <div className="h-3.5 bg-[#EAE7F0] rounded w-20" />
          </div>

          {/* Status Column */}
          <div className="col-span-1">
            <div className="h-6 bg-[#EAE7F0] rounded-full w-24" />
          </div>

          {/* Actions Column */}
          <div className="col-span-1 flex items-center gap-2 justify-end">
            <div className="h-7 w-12 bg-[#EAE7F0] rounded-lg" />
            <div className="h-7 w-14 bg-[#EAE7F0] rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
};
