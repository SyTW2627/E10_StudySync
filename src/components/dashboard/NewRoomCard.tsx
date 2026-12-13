'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import CreateRoomForm from '@/components/rooms/CreateRoomForm';
import { Plus } from 'lucide-react';

export default function NewRoomCard() {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <div
        onClick={() => setAbierto(true)}
        className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-muted-foreground/30 bg-muted/20 p-6 cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/40 min-h-[220px]"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Plus className="h-6 w-6" />
        </div>
        <div className="text-center">
          <p className="font-semibold text-foreground">Crear una sala nueva</p>
          <p className="text-sm text-muted-foreground">Empieza una sesión de estudio</p>
        </div>
      </div>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="sm:max-w-2xl">
          <DialogTitle>Crear sala</DialogTitle>
          <CreateRoomForm onCreada={() => setAbierto(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
