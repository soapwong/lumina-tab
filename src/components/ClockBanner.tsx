import { useEffect, useState } from 'react';
import { Keyboard } from 'lucide-react';

interface ClockBannerProps {
  enableNumberHotkeys: boolean;
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function getGreeting(hour: number): string {
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function ClockBanner({ enableNumberHotkeys }: ClockBannerProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const month = now.getMonth() + 1;
  const date = now.getDate();
  const weekday = WEEKDAYS[now.getDay()];
  const greeting = getGreeting(now.getHours());
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.userAgent);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-1 select-none">
      <div className="flex items-baseline gap-3">
        <span
          className="text-[28px] sm:text-[32px] font-bold tracking-tight tabular-nums leading-none"
          style={{ color: 'var(--text-primary)' }}
        >
          {hours}:{minutes}
        </span>
        <div className="flex items-center gap-2 text-[13px]">
          <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {greeting}
          </span>
          <span style={{ color: 'var(--text-muted)' }}>·</span>
          <span style={{ color: 'var(--text-muted)' }}>
            {month}月{date}日 {weekday}
          </span>
        </div>
      </div>

      <div
        className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11.5px] font-medium"
        style={{
          backgroundColor: 'var(--surface-pill)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <Keyboard className="w-3.5 h-3.5 opacity-75" />
        <span>
          {isMac ? '⌘K' : 'Alt+K'} / <code className="font-mono">/</code> 搜收藏
          {enableNumberHotkeys ? ' · 数字 1~9 直达' : ''}
        </span>
      </div>
    </div>
  );
}
