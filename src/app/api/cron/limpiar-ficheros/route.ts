import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { BUCKET_FICHEROS } from '@/lib/ficheros/validaciones';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TAMANO_LOTE = 100;

function autorizacionValida(authHeader: string | null, secreto: string): boolean {
  if (!authHeader) return false;
  const esperado = `Bearer ${secreto}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(esperado);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function ejecutarLimpieza(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { error: 'CRON_SECRET no está configurado en el servidor.' },
      { status: 500 }
    );
  }

  if (!autorizacionValida(request.headers.get('authorization'), cronSecret)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  let supabase;
  try {
    supabase = createAdminClient();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error de configuración' },
      { status: 500 }
    );
  }

  const { data: ficheros, error: selectError } = await supabase
    .from('ficheros')
    .select('id, url, salas!inner(activa)')
    .eq('salas.activa', false);

  if (selectError) {
    return NextResponse.json({ error: selectError.message }, { status: 500 });
  }

  const huerfanos = ficheros ?? [];
  if (huerfanos.length === 0) {
    return NextResponse.json({ ok: true, eliminados: 0 });
  }

  let eliminados = 0;

  for (let i = 0; i < huerfanos.length; i += TAMANO_LOTE) {
    const lote = huerfanos.slice(i, i + TAMANO_LOTE);
    const rutas = lote.map((f) => f.url).filter(Boolean);
    const ids = lote.map((f) => f.id);

    if (rutas.length > 0) {
      const { error: storageError } = await supabase.storage
        .from(BUCKET_FICHEROS)
        .remove(rutas);

      if (storageError) {
        return NextResponse.json(
          { error: storageError.message, eliminados },
          { status: 500 }
        );
      }
    }

    const { error: deleteError } = await supabase
      .from('ficheros')
      .delete()
      .in('id', ids);

    if (deleteError) {
      return NextResponse.json(
        { error: deleteError.message, eliminados },
        { status: 500 }
      );
    }

    eliminados += ids.length;
  }

  return NextResponse.json({ ok: true, eliminados });
}

export async function GET(request: Request) {
  return ejecutarLimpieza(request);
}

export async function POST(request: Request) {
  return ejecutarLimpieza(request);
}