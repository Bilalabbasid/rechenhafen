'use client';

import React, { useState } from 'react';

/**
 * Contact by e-mail without the address in the page source (spam bots read the HTML).
 *
 * `encoded` is the Base64 form from encodedContactEmail(). A click opens the visitor's mail program and
 * also shows the address: without a configured mail program the button would otherwise do nothing, and the
 * Impressum has to make the address available (§ 5 Abs. 1 Nr. 2 DDG).
 */
export default function ContactEmailButton({ encoded, label = 'E-Mail schreiben' }: { encoded: string; label?: string }) {
  const [address, setAddress] = useState('');

  const handleClick = () => {
    const email = window.atob(encoded);
    setAddress(email);
    window.location.href = `mailto:${email}`;
  };

  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-3)' }}>
      <button
        type="button"
        onClick={handleClick}
        style={{
          background: 'var(--color-primary)',
          color: '#fff',
          border: 'none',
          borderRadius: 'var(--radius-md)',
          padding: '10px 18px',
          fontFamily: 'inherit',
          fontSize: '0.95rem',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {label}
      </button>
      <span aria-live="polite" style={{ overflowWrap: 'anywhere' }}>
        {address && (
          <a href={`mailto:${address}`} style={{ color: 'var(--color-primary)' }}>
            {address}
          </a>
        )}
      </span>
      <noscript>Für die E-Mail-Adresse aktivieren Sie bitte JavaScript.</noscript>
    </span>
  );
}
