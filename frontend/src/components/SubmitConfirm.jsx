import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink } from 'lucide-react';
import { api } from '../api/client.js';
import { Modal, Spinner } from './ui.jsx';

/**
 * Two-step confirmation.
 * Step 1  "Yes, I have submitted" → server issues a short-lived, single-purpose token.
 * Step 2  "Confirm submission"    → token is sent back; only then is the confirmation stored.
 */
export default function SubmitConfirm({ assignment, open, onClose, onDone }) {
  const [step, setStep] = useState(1);
  const [token, setToken] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setStep(1);
      setToken(null);
      setError('');
      setBusy(false);
    }
  }, [open]);

  if (!assignment) return null;

  const proceed = async () => {
    setBusy(true);
    setError('');
    try {
      const d = await api.post(`/assignments/${assignment.id}/confirm/request`);
      setToken(d.token);
      setStep(2);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      const d = await api.post(`/assignments/${assignment.id}/confirm`, { token });
      onDone(d);
    } catch (e) {
      setError(e.message);
      if (e.status === 410) setStep(1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={step === 1 ? 'Have you submitted your work?' : 'Confirm your submission'}
      footer={
        step === 1 ? (
          <>
            <button className="btn btn-secondary" onClick={onClose} disabled={busy}>
              Not yet
            </button>
            <button className="btn btn-primary" onClick={proceed} disabled={busy}>
              {busy && <Spinner />} Yes, I have submitted
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-secondary" onClick={() => setStep(1)} disabled={busy}>
              <ArrowLeft size={16} /> Go back
            </button>
            <button className="btn btn-primary" onClick={confirm} disabled={busy}>
              {busy ? <Spinner /> : <CheckCircle2 size={17} />} Confirm submission
            </button>
          </>
        )
      }
    >
      <p className="text-[15px] text-ink-soft">
        {step === 1 ? (
          <>
            Only continue once your files for <strong className="text-ink">{assignment.title}</strong> are uploaded to the
            professor's OneDrive folder.
          </>
        ) : (
          <>
            This tells your professor and group that you submitted <strong className="text-ink">{assignment.title}</strong>.
            You can't undo it.
          </>
        )}
      </p>
      {step === 1 && (
        <a href={assignment.oneDriveLink} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
          Open OneDrive folder <ExternalLink size={14} />
        </a>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-bad-50 px-3 py-2 text-sm text-bad-700">
          {error}
        </p>
      )}
    </Modal>
  );
}
