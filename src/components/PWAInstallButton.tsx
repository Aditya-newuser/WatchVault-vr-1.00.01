import { useState } from 'react';
import { ChevronRight, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'row' | 'button';
}

export function PWAInstallButton({ variant = 'button' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'row' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-light-surface-container-high/60 dark:hover:bg-dark-surface-container-high/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <Smartphone className="w-5 h-5 text-completed-green-light dark:text-completed-green shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                Install App
              </p>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {isInstallable
                  ? 'Add WatchVault directly to your home screen'
                  : 'Install on Android, iPhone, or desktop'}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-light-surface-container dark:bg-dark-surface-container text-completed-green-light dark:text-completed-green border border-light-outline-variant dark:border-dark-outline-variant text-xs font-semibold hover:border-completed-green transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Install App</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm p-0 md:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install WatchVault"
            className="w-full max-w-sm rounded-t-3xl md:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
                  Install WatchVault
                </h2>
                <p className="mt-0.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {isIOS
                    ? 'Add to your iPhone or iPad home screen'
                    : 'Install as a full-screen offline app'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="w-8 h-8 rounded-full flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container-high cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm text-light-on-surface dark:text-dark-on-surface space-y-2 list-decimal list-inside">
                <li>Open WatchVault in <strong>Safari</strong>.</li>
                <li>Tap the <strong>Share</strong> icon in the bottom toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to install.</li>
              </ol>
            ) : (
              <ol className="text-sm text-light-on-surface dark:text-dark-on-surface space-y-2 list-decimal list-inside">
                <li>Open the app URL in <strong>Chrome</strong> (not inside the preview frame).</li>
                <li>Tap the <strong>⋮ menu</strong> in the top-right corner.</li>
                <li>Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>).</li>
                <li>Confirm <strong>Install</strong> — it launches full-screen offline.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-electric-purple text-white text-sm font-semibold cursor-pointer hover:bg-electric-purple-hover"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
