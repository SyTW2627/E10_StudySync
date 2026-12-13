import { NextResponse } from 'next/server';
import { abandonarSala } from '@/lib/salas/sesiones-actions';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'Sala no válida' }, { status: 400 });
  }

  const res = await abandonarSala(id);
  if ('error' in res && res.error) {
    const status = res.error === 'No autenticado' ? 401 : 500;
    return NextResponse.json({ error: res.error }, { status });
  }

  return NextResponse.json({ ok: true });
}