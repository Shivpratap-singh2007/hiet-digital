import React, { useMemo, useState } from 'react';

interface VirtualListProps<T> {
  items: T[];
  itemHeight: number;
  containerHeight: number;
  overscan?: number;
  getKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  className?: string;
}

export function computeVirtualWindow(params: {
  totalItems: number;
  itemHeight: number;
  containerHeight: number;
  scrollTop: number;
  overscan?: number;
}) {
  const { totalItems, itemHeight, containerHeight, scrollTop, overscan = 4 } = params;
  if (totalItems <= 0 || itemHeight <= 0) {
    return { startIndex: 0, endIndex: -1, offsetY: 0, totalHeight: 0 };
  }
  const visibleCount = Math.ceil(containerHeight / itemHeight);
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const endIndex = Math.min(totalItems - 1, startIndex + visibleCount + overscan * 2);
  return {
    startIndex,
    endIndex,
    offsetY: startIndex * itemHeight,
    totalHeight: totalItems * itemHeight,
  };
}

/**
 * Zero-dependency windowed virtual list so thousands of students/logs stay 60fps on phones.
 */
export function VirtualList<T>({
  items,
  itemHeight,
  containerHeight,
  overscan = 4,
  getKey,
  renderItem,
  className = '',
}: VirtualListProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);

  const windowInfo = useMemo(
    () =>
      computeVirtualWindow({
        totalItems: items.length,
        itemHeight,
        containerHeight,
        scrollTop,
        overscan,
      }),
    [items.length, itemHeight, containerHeight, scrollTop, overscan]
  );

  const slice =
    windowInfo.endIndex >= windowInfo.startIndex
      ? items.slice(windowInfo.startIndex, windowInfo.endIndex + 1)
      : [];

  return (
    <div
      className={`overflow-y-auto overscroll-contain relative ${className}`}
      style={{ height: containerHeight }}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      <div style={{ height: windowInfo.totalHeight, position: 'relative' }}>
        <div
          style={{
            transform: `translateY(${windowInfo.offsetY}px)`,
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
          }}
        >
          {slice.map((item, localIdx) => {
            const index = windowInfo.startIndex + localIdx;
            return (
              <div key={getKey(item, index)} style={{ height: itemHeight }}>
                {renderItem(item, index)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
