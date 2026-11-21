// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FriendsModal, type AmigoModal } from '@/components/profile/FriendsModal';

const AHORA = new Date('2026-06-15T12:00:00Z').getTime();
const hace = (minutos: number) => new Date(AHORA - minutos * 60000).toISOString();

const amigo = (extra: Partial<AmigoModal> & { id: string; nombre: string }): AmigoModal => ({
  avatar_url: null,
  color: '#824C71',
  online: false,
  ...extra,
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('FriendsModal', () => {
  it('sin amigos muestra el estado vacío y el contador a 0', () => {
    render(<FriendsModal amigos={[]} onClose={() => {}} />);
    expect(screen.getByRole('heading', { name: /Amigos · 0/ })).toBeTruthy();
    expect(screen.getByText('Aún no tienes amigos en StudySync.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByText(/activo/)).toBeNull();
  });

  it('lista a los amigos con su contador e iniciales', () => {
    render(
      <FriendsModal
        amigos={[amigo({ id: '1', nombre: 'Ana López' }), amigo({ id: '2', nombre: 'bruno' })]}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole('heading', { name: /Amigos · 2/ })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('AL')).toBeTruthy();
    expect(screen.getByText('B')).toBeTruthy();
  });

  it('muestra una insignia en singular con un solo amigo activo', () => {
    render(
      <FriendsModal
        amigos={[amigo({ id: '1', nombre: 'Ana López', online: true }), amigo({ id: '2', nombre: 'Bruno Gil' })]}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText('1 activo')).toBeTruthy();
  });

  it('muestra la insignia en plural con varios amigos activos', () => {
    render(
      <FriendsModal
        amigos={[
          amigo({ id: '1', nombre: 'Ana López', online: true }),
          amigo({ id: '2', nombre: 'Bruno Gil', online: true }),
        ]}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText('2 activos')).toBeTruthy();
  });

  it('ordena primero a los conectados y luego a los desconectados', () => {
    render(
      <FriendsModal
        amigos={[
          amigo({ id: '1', nombre: 'Offline Uno' }),
          amigo({ id: '2', nombre: 'Online Dos', online: true }),
          amigo({ id: '3', nombre: 'Offline Tres' }),
        ]}
        onClose={() => {}}
      />,
    );
    const nombres = screen
      .getAllByRole('listitem')
      .map((li) => within(li).getByText(/^(Online|Offline) /).textContent);
    expect(nombres).toEqual(['Online Dos', 'Offline Uno', 'Offline Tres']);
  });

  it('un amigo conectado en una sala muestra el nombre de la sala', () => {
    render(
      <FriendsModal
        amigos={[amigo({ id: '1', nombre: 'Ana López', online: true, nombre_sala: 'Álgebra: repaso' })]}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText('Estudiando en Álgebra: repaso')).toBeTruthy();
  });

  it('un amigo conectado sin sala aparece como estudiando ahora', () => {
    render(<FriendsModal amigos={[amigo({ id: '1', nombre: 'Ana López', online: true })]} onClose={() => {}} />);
    expect(screen.getByText('Estudiando ahora')).toBeTruthy();
  });

  it('un amigo desconectado sin fecha de actividad aparece sin actividad reciente', () => {
    render(<FriendsModal amigos={[amigo({ id: '1', nombre: 'Ana López' })]} onClose={() => {}} />);
    expect(screen.getByText('Sin actividad reciente')).toBeTruthy();
  });

  it.each([
    [0, 'Activo ahora mismo'],
    [5, 'Activo hace 5 min'],
    [59, 'Activo hace 59 min'],
    [120, 'Activo hace 2h'],
    [23 * 60, 'Activo hace 23h'],
    [3 * 24 * 60, 'Activo hace 3d'],
  ])('un amigo desconectado activo hace %i minutos muestra "%s"', (minutos, texto) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(AHORA);
    render(
      <FriendsModal
        amigos={[amigo({ id: '1', nombre: 'Ana López', ultimo_activo: hace(minutos) })]}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText(texto)).toBeTruthy();
  });

  it('pinta un punto de conexión solo para los amigos conectados', () => {
    const { container } = render(
      <FriendsModal
        amigos={[amigo({ id: '1', nombre: 'Ana López', online: true }), amigo({ id: '2', nombre: 'Bruno Gil' })]}
        onClose={() => {}}
      />,
    );
    const items = container.querySelectorAll('li');
    expect(items[0].querySelector('.bg-emerald-500.rounded-full.border-2')).not.toBeNull();
    expect(items[1].querySelector('.bg-emerald-500.rounded-full.border-2')).toBeNull();
  });

  it('el botón de cerrar llama a onClose', async () => {
    const u = userEvent.setup();
    const onClose = vi.fn();
    render(<FriendsModal amigos={[]} onClose={onClose} />);
    await u.click(screen.getByRole('button'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hacer clic en el fondo oscuro llama a onClose', async () => {
    const u = userEvent.setup();
    const onClose = vi.fn();
    const { container } = render(<FriendsModal amigos={[]} onClose={onClose} />);
    await u.click(container.querySelector('.backdrop-blur-sm') as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
