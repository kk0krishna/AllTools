"use client";

import { useState, type DragEvent } from "react";
import { ArrowLeft, ArrowRight, Loader2, Trash2, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatSize } from "./parts";
import { FileThumb, Preview, canPreview } from "./preview";

export interface Picked {
  id: number;
  file: File;
  pages?: number;
}

export const CARD_HEIGHT = 150;
export const CARD_WIDTH = "w-[calc(50%-0.5rem)] max-w-40 sm:w-40"; // two per row on phones
const CARD_DRAG = "application/x-pdf-card";

/** One chosen file in the tray: picture of its first page, name, size and its own small tools. */
export function FileCard({ picked, index, count, sortable, loading, onMove, onDropCard, onRemove }: {
  picked: Picked;
  index: number;
  count: number;
  /** The order of the files matters to this tool. */
  sortable: boolean;
  loading: boolean;
  onMove: (to: number) => void;
  onDropCard: (draggedId: number) => void;
  onRemove: () => void;
}) {
  const { file, pages } = picked;
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);
  const canSort = sortable && count > 1;
  const isCard = (e: DragEvent) => e.dataTransfer.types.includes(CARD_DRAG);
  return (
    <li
      draggable={canSort}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(CARD_DRAG, String(picked.id));
      }}
      onDragOver={(e) => {
        if (!isCard(e)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        if (!isCard(e)) return;
        e.preventDefault();
        onDropCard(Number(e.dataTransfer.getData(CARD_DRAG)));
      }}
      className={`${CARD_WIDTH} ${canSort ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <div className={`relative flex items-center justify-center rounded-lg border-2 bg-card p-3 transition-colors ${over ? "border-primary" : "border-transparent"}`} style={{ height: CARD_HEIGHT }}>
        {loading ? <Loader2 className="size-6 animate-spin text-muted-foreground" /> : <FileThumb file={file} />}
        {canSort && <span className="absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span>}
      </div>
      <p className="mt-1.5 truncate text-center text-sm font-medium" title={file.name}>{file.name}</p>
      <p className="text-center text-xs tabular-nums text-muted-foreground">{formatSize(file.size)}{pages !== undefined && ` · ${pages} page${pages === 1 ? "" : "s"}`}</p>
      <div className="mt-0.5 flex justify-center">
        {canSort && <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${file.name} earlier`} title="Move earlier" disabled={index === 0} onClick={() => onMove(index - 1)}><ArrowLeft /></Button>}
        {canPreview(file) && <Button type="button" size="icon-sm" variant="ghost" aria-label={`Preview ${file.name}`} title="Preview" onClick={() => setOpen(true)}><ZoomIn /></Button>}
        <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${file.name}`} title="Remove" onClick={onRemove} className="hover:text-alarm"><Trash2 /></Button>
        {canSort && <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${file.name} later`} title="Move later" disabled={index === count - 1} onClick={() => onMove(index + 1)}><ArrowRight /></Button>}
      </div>
      {open && <Preview file={file} onClose={() => setOpen(false)} />}
    </li>
  );
}
