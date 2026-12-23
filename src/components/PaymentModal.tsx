import { Check, Copy, Download, ExternalLink, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatMoney, roundCurrency } from '../utils/order';

export const PAYMENT_QR_IMAGE_PATH =
  '/assets/aistudio/sub_cache_folder_1798019750464_76153877.jpg';
export const PAYMENT_UPI_ID = '8949843807@ptsbi';

export interface PaymentModalContext {
  payerName?: string;
  amount?: number;
  note?: string;
}

interface PaymentModalProps {
  open: boolean;
  context: PaymentModalContext | null;
  onClose: () => void;
}

function buildUpiLink(context: PaymentModalContext | null): string {
  const params = new URLSearchParams({
    pa: PAYMENT_UPI_ID,
    pn: 'Dravidam Team Order',
    cu: 'INR',
  });
  if (context?.amount && context.amount > 0) {
    params.set('am', roundCurrency(context.amount).toFixed(2));
  }
  const noteParts = ['Dravidam Team Order'];
  if (context?.payerName?.trim()) {
    noteParts.push(context.payerName.trim());
  }
  params.set('tn', context?.note?.trim() || noteParts.join(' - '));
  return `upi://pay?${params.toString()}`;
}

export function PaymentModal({ open, context, onClose }: PaymentModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_UPI_ID);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = PAYMENT_UPI_ID;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (ok) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2200);
        }
      } catch {
        // Ignore clipboard errors in restricted browsers
      }
    }
  };

  const hasAmount = Boolean(context?.amount && context.amount > 0);
  const upiLink = buildUpiLink(context);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="payment-modal-title"
      className="no-print m-auto max-h-[92vh] w-[min(92vw,440px)] overflow-hidden rounded-xl border border-border-warm bg-cream p-0 text-espresso shadow-xl backdrop:bg-espresso/55"
    >
      <div className="flex items-center justify-between border-b border-border-warm bg-white px-5 py-3.5">
        <h2 id="payment-modal-title" className="font-display text-lg font-semibold text-espresso">
          Pay via UPI
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close payment QR"
          className="flex h-9 w-9 items-center justify-center rounded-md text-umber transition-colors hover:bg-parchment hover:text-espresso focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[calc(92vh-64px)] overflow-y-auto px-5 py-5">
        {(context?.payerName || hasAmount) && (
          <div className="mb-4 flex items-baseline justify-between gap-3 rounded-lg border border-border-warm bg-white px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs text-umber">Paying for</p>
              <p className="truncate text-sm font-semibold text-espresso">
                {context?.payerName?.trim() || 'Dravidam Team Order'}
              </p>
            </div>
            {hasAmount && context?.amount !== undefined && (
              <div className="shrink-0 text-right">
                <p className="text-xs text-umber">Amount (incl. 5% GST)</p>
                <p className="text-lg font-bold text-espresso tabular-nums">
                  {formatMoney(context.amount)}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="rounded-xl border border-border-warm bg-white p-3">
          <img
            src={PAYMENT_QR_IMAGE_PATH}
            alt={`UPI payment QR code for ${PAYMENT_UPI_ID}`}
            referrerPolicy="no-referrer"
            className="mx-auto aspect-square w-full max-w-[300px] rounded-lg object-contain"
          />
          <p className="mt-2.5 text-center text-xs text-umber">
            Scan with Paytm, Google Pay, PhonePe, or any UPI app
          </p>
        </div>

        {/* UPI ID with quick copy */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-border-warm bg-white px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-umber">UPI ID</p>
            <p className="truncate text-sm font-semibold text-espresso select-all">
              {PAYMENT_UPI_ID}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyUpi()}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-border-warm bg-cream px-3 py-1.5 text-xs font-semibold text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-leaf" aria-hidden="true" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy
              </>
            )}
          </button>
        </div>

        {/* Action buttons for mobile users */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a
            href={upiLink}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-roast px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-roast-dark whitespace-nowrap"
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hasAmount && context?.amount !== undefined
              ? `Pay ${formatMoney(context.amount)}`
              : 'Open UPI App'}
          </a>
          <a
            href={PAYMENT_QR_IMAGE_PATH}
            download="dravidam-payment-qr.jpg"
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border-warm bg-white px-4 py-2.5 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            Save QR
          </a>
        </div>
      </div>
    </dialog>
  );
}
