'use client';
import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import CreateRoomForm from '@/components/rooms/CreateRoomForm'; // sin llaves, es default

export function CreateRoomButton() {
  const [abierto, setAbierto] = useState(false);

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <button
        onClick={() => setAbierto(true)}
        className="px-4 py-2 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity flex items-center gap-2"
      >
        Crear sala <span>→</span>
      </button>
      <DialogContent className="sm:max-w-2xl">
        <DialogTitle>Crear sala</DialogTitle>
        <CreateRoomForm onCreada={() => setAbierto(false)} />
      </DialogContent>
    </Dialog>
  );
}