import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { auth } from '../../lib/firebase';
import { openStoredFile } from '../../lib/fileStore';

interface CertificateLinkProps {
  url: string;
  name: string;
  className: string;
}

/** Opens a certificate saved in Firestore ("file:…") or at a normal https URL. */
export const CertificateLink: React.FC<CertificateLinkProps> = ({ url, name, className }) => {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpen = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setOpening(true);
    setError(null);
    try {
      await openStoredFile(uid, url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'couldn’t open the certificate');
    } finally {
      setOpening(false);
    }
  };

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={() => void handleOpen()} disabled={opening} className={`${className} cursor-pointer disabled:opacity-60`}>
        <Emoji name="paperclip" size={14} />
        <span>{opening ? 'opening…' : name}</span>
        <ExternalLink className="w-3.5 h-3.5" />
      </button>
      {error && <span className="text-[0.8125rem] font-bold text-[#670626]">{error}</span>}
    </span>
  );
};
