import { useEffect, useState } from 'react';
import { Card } from './ui';

const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** How to put Money Hub on the Home Screen, and whether this device keeps the data safe from cleanup. */
export function InstallHelp() {
  const [kept, setKept] = useState<boolean | null>(null);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setKept).catch(() => setKept(null));
  }, []);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);

  return (
    <Card title="On your phone">
      {standalone() ? (
        <p>Money Hub is installed on this device. It opens offline and updates when you tap Update.</p>
      ) : ios ? (
        <ol className="steps">
          <li>Open this page in Safari.</li>
          <li>Tap the Share button, then <strong>Add to Home Screen</strong>.</li>
          <li>Open Money Hub from its icon from now on. Your data lives with the icon, so keep using it.</li>
        </ol>
      ) : (
        <ol className="steps">
          <li>In Chrome, open the ⋮ menu.</li>
          <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
          <li>Open Money Hub from its icon from now on.</li>
        </ol>
      )}
      <p className="hint">
        {kept === true
          ? 'This device is set to keep Money Hub data even when storage runs low.'
          : 'Browsers can clear website data they think is unused. Installing the app and saving backups keeps it safe.'}
      </p>
    </Card>
  );
}
