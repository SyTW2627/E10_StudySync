// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import RoomsList from '@/components/dashboard/RoomList';

// RoomsList es un Server Component asíncrono: se resuelve la promesa y se pinta su resultado
async function pintar() {
  return render(await RoomsList());
}

describe('RoomList', () => {
  it('lista las tres salas de ejemplo con su nombre', async () => {
    await pintar();
    expect(screen.getByRole('heading', { name: 'Aula #234' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Aula #898' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Aula #512' })).toBeTruthy();
  });

  it('cada sala muestra su asignatura, estado y ocupación', async () => {
    await pintar();
    expect(screen.getByText('MATEMÁTICA DISCRETA')).toBeTruthy();
    expect(screen.getByText('CÁLCULO I')).toBeTruthy();
    expect(screen.getByText('Descansando')).toBeTruthy();
    expect(screen.getAllByText('Estudiando')).toHaveLength(2);
    expect(screen.getByText('6/10')).toBeTruthy();
  });

  it('mezcla salas públicas y privadas', async () => {
    await pintar();
    expect(screen.getAllByText('Pública')).toHaveLength(2);
    expect(screen.getAllByText('Privada')).toHaveLength(1);
  });

  it('termina con la tarjeta para crear una sala nueva', async () => {
    await pintar();
    expect(screen.getByRole('heading', { name: 'Crear una sala nueva' })).toBeTruthy();
    expect(screen.getByText(/Elige asignatura, límite de participantes/)).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(4);
  });
});
