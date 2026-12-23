import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { MENU_IMAGE_PATH } from '../data/menu';

interface MenuPhotoModalProps {
  open: boolean;
  onClose: () => void;
}

export function MenuPhotoModal({ open, onClose }: MenuPhotoModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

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
      aria-labelledby="menu-photo-title"
      className="no-print m-auto max-h-[90vh] w-[min(92vw,760px)] overflow-hidden rounded-xl border border-border-warm bg-cream p-0 text-espresso shadow-xl backdrop:bg-espresso/50"
    >
      <div className="flex items-center justify-between border-b border-border-warm bg-white px-5 py-3.5">
        <h2 id="menu-photo-title" className="font-display text-lg font-semibold text-espresso">
          Original Dravidam Menu
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu photo"
          className="flex h-9 w-9 items-center justify-center rounded-md text-umber transition-colors hover:bg-parchment hover:text-espresso focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[calc(90vh-64px)] overflow-y-auto bg-parchment p-4">
        <img
          src={MENU_IMAGE_PATH}
          alt="Original Dravidam Café printed menu showing categories, dishes, and prices"
          referrerPolicy="no-referrer"
          className="mx-auto h-auto max-w-full rounded-lg border border-border-warm bg-white"
        />
      </div>
    </dialog>
  );
}
