import React from 'react';

export function StatCard({ label, value, hint, icon: Icon, tone = 'default', testId }) {
  const valueRef = React.useRef(null);
  const valueText = String(value ?? '');
  const tones = {
    default: 'text-zinc-900',
    success: 'text-emerald-600',
    warning: 'text-amber-600',
    danger: 'text-red-600',
    info: 'text-blue-600',
  };

  React.useLayoutEffect(() => {
    const node = valueRef.current;
    if (!node) return undefined;

    const fitValue = () => {
      if (!node.isConnected || !node.clientWidth) return;

      let low = 10;
      let high = 30;

      for (let i = 0; i < 12; i += 1) {
        const candidate = (low + high) / 2;
        node.style.fontSize = `${candidate}px`;

        if (node.scrollWidth <= node.clientWidth) {
          low = candidate;
        } else {
          high = candidate;
        }
      }

      node.style.fontSize = `${low}px`;
    };

    const observer = new ResizeObserver(fitValue);
    observer.observe(node.parentElement);
    fitValue();
    document.fonts?.ready.then(fitValue);

    return () => observer.disconnect();
  }, [valueText]);

  return (
    <div className="stat-tile @container p-3 sm:p-4 xl:p-6" data-testid={testId}>
      <div className="flex items-start justify-between">
        <div className="overline">{label}</div>
        {Icon && (
          <div className="h-8 w-8 flex items-center justify-center rounded-md bg-zinc-50 border border-border text-zinc-700">
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div ref={valueRef} className={`mt-3 max-w-full whitespace-nowrap text-3xl font-semibold tracking-tight leading-none ${tones[tone]}`}>{value}</div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
