import React from 'react';
import { secondary } from './shared';

export const PAGE = 50;

/** Aparece enquanto a lista veio cheia, ou seja, pode haver registros mais antigos. */
export function ShowMore({ count, limit, onMore }: { count: number; limit: number; onMore: () => void }) {
  if (count < limit || limit >= 5000) return null;
  return <button type="button" className={secondary} onClick={onMore}>Mostrar mais antigos</button>;
}
