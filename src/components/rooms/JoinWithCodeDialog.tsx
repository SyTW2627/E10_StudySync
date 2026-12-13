'use client';

import { useActionState, useRef } from 'react';
import { unirseConCodigo } from '@/lib/salas/unirse-codigo-actions';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function UnirseConCodigoDialog() {
  const [state, action, pending] = useActionState(unirseConCodigo, {});

  return (
    <Dialog>
      <DialogTrigger className="px-4 py-2 text-sm font-semibold text-primary border border-border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer">
        Unirse con código
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Unirse a sala privada</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="codigo">Código de acceso</Label>
            <Input
              id="codigo"
              name="codigo"
              placeholder="Ej: AB3X7QP"
              maxLength={7}
              className="font-mono uppercase tracking-widest text-center text-lg"
              autoComplete="off"
            />
          </div>
          {state.error && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}