import React from 'react';
import type { PublicTab } from '../../../shared/publicTabs';
import { Skeleton } from './Skeleton';

interface PublicPageSkeletonProps {
  tab?: PublicTab;
  tabs?: PublicTab[];
}

const PublicTabsSkeleton: React.FC<{
  activeTab: PublicTab;
  tabs: PublicTab[];
}> = ({ activeTab, tabs }) => (
  <div
    className={`mb-4 grid ${tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-1 rounded-xl border border-border bg-surface p-1`}
  >
    {tabs.map(tab => (
      <div
        key={tab}
        className={`flex min-h-11 items-center justify-center rounded-lg px-3 ${
          tab === activeTab ? 'bg-surface-2' : ''
        }`}
      >
        <span className="sr-only">
          {tab === 'queue' ? 'Fila' : tab === 'appointments' ? 'Agenda' : 'Perfil'}
        </span>
        <Skeleton width="3.5rem" height="0.75rem" />
      </div>
    ))}
  </div>
);

const PublicQueueSkeleton: React.FC = () => (
  <>
    <section className="relative mb-6 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <div className="absolute inset-y-0 left-0 w-1.5 bg-border-strong" />
      <div className="pl-5 pr-5 pt-5 pb-5 sm:pl-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton width="5rem" height="0.625rem" />
            <Skeleton width="65%" height="1.25rem" />
            <Skeleton width="45%" height="0.75rem" />
          </div>
          <Skeleton width="6rem" height="1.5rem" variant="rounded" />
        </div>
        <div className="mb-4">
          <Skeleton width="7rem" height="2.5rem" />
          <Skeleton className="mt-2" width="11rem" height="0.625rem" />
        </div>
        <div className="flex gap-2.5 rounded-xl border border-border bg-bg/80 px-3.5 py-3">
          <Skeleton variant="circle" width="1rem" height="1rem" />
          <Skeleton className="flex-1" height="2rem" />
        </div>
      </div>
    </section>

    <div className="mb-8 grid grid-cols-2 gap-4">
      {[0, 1].map(item => (
        <div key={item} className="rounded-xl border border-border bg-surface p-4 text-center">
          <Skeleton className="mx-auto mb-2" width="2.5rem" height="2rem" />
          <Skeleton className="mx-auto" width="5rem" height="0.625rem" />
        </div>
      ))}
    </div>

    <div className="mb-8 space-y-2">
      <Skeleton className="w-full" height="3.75rem" variant="rounded" />
    </div>

    <div className="mb-4 flex items-center gap-3">
      <Skeleton width="9rem" height="1.25rem" />
      <Skeleton width="2rem" height="1.25rem" variant="rounded" />
    </div>
    <div className="space-y-4">
      {[0, 1].map(item => (
        <div key={item} className="mb-3 rounded-lg border border-border bg-surface p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <Skeleton width="2.5rem" height="2.5rem" variant="circle" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton width="60%" height="1.125rem" />
              <Skeleton width="42%" height="0.875rem" />
              <Skeleton width="35%" height="0.75rem" />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Skeleton width="5rem" height="2rem" variant="rounded" />
            <Skeleton width="5rem" height="2rem" variant="rounded" />
          </div>
        </div>
      ))}
    </div>
  </>
);

const PublicAppointmentsSkeleton: React.FC = () => (
  <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-6">
    <div className="space-y-2">
      <Skeleton width="45%" height="1.25rem" />
      <Skeleton width="75%" height="0.875rem" />
    </div>
    <div className="space-y-2">
      <Skeleton width="6rem" height="0.75rem" />
      <Skeleton className="w-full" height="2.75rem" variant="rounded" />
    </div>
    <div className="space-y-2">
      <Skeleton width="5rem" height="0.75rem" />
      <Skeleton className="w-full" height="2.75rem" variant="rounded" />
    </div>
    <div className="space-y-3 rounded-xl border border-border p-3">
      <div className="flex items-center justify-between">
        <Skeleton width="2.5rem" height="2.5rem" variant="rounded" />
        <Skeleton width="8rem" height="1rem" />
        <Skeleton width="2.5rem" height="2.5rem" variant="rounded" />
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {Array.from({ length: 14 }).map((_, index) => (
          <Skeleton key={index} className="w-full" height="2.25rem" variant="rounded" />
        ))}
      </div>
    </div>
    <Skeleton className="w-full" height="2.75rem" variant="rounded" />
  </section>
);

export const PublicProfileSkeleton: React.FC = () => (
  <div className="space-y-4 pb-16" aria-hidden>
    <section className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="p-4 sm:p-6">
        <div className="flex items-center gap-4 sm:gap-7">
          <div className="h-20 w-20 shrink-0 rounded-full bg-border p-1 sm:h-28 sm:w-28">
            <Skeleton className="h-full w-full" variant="circle" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton width="70%" height="1.5rem" />
            <Skeleton width="45%" height="0.75rem" />
            <div className="mt-3 flex gap-6">
              <Skeleton width="4rem" height="2rem" />
              <Skeleton width="4rem" height="2rem" />
            </div>
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <Skeleton width="55%" height="0.75rem" />
          <Skeleton width="75%" height="0.875rem" />
          <Skeleton width="60%" height="0.75rem" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {[0, 1, 2].map(item => (
            <Skeleton key={item} width="6rem" height="2.5rem" variant="rounded" />
          ))}
        </div>
      </div>
      <div className="flex gap-3 px-4 pb-4 sm:px-6">
        {[0, 1, 2].map(item => (
          <div key={item} className="space-y-1">
            <Skeleton width="3.75rem" height="3.75rem" variant="circle" />
            <Skeleton className="mx-auto" width="2.5rem" height="0.5rem" />
          </div>
        ))}
      </div>
      <div className="flex gap-2 border-t border-border px-2 sm:px-4">
        {[0, 1, 2, 3].map(item => (
          <Skeleton key={item} className="my-3" width="4rem" height="1.5rem" />
        ))}
      </div>
    </section>
    <section className="rounded-2xl border border-border bg-surface p-2 sm:p-4">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="w-full" height="6rem" variant="rounded" />
        ))}
      </div>
    </section>
  </div>
);

export const PublicPageSkeleton: React.FC<PublicPageSkeletonProps> = ({
  tab = 'queue',
  tabs = ['queue', 'appointments', 'profile'],
}) => (
  <div className="min-h-dvh bg-bg" aria-hidden>
    <main className="mx-auto max-w-md px-4 pt-6 sm:max-w-xl md:max-w-3xl lg:max-w-4xl">
      <PublicTabsSkeleton activeTab={tab} tabs={tabs} />
      {tab === 'queue' ? (
        <PublicQueueSkeleton />
      ) : tab === 'appointments' ? (
        <PublicAppointmentsSkeleton />
      ) : (
        <PublicProfileSkeleton />
      )}
    </main>
  </div>
);
