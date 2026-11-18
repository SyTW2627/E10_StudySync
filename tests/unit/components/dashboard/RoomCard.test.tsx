// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import RoomCard, { type Room } from '@/components/dashboard/RoomCard';

const sala = (extra: Partial<Room> = {}): Room => ({
  id: '1',
  subject: 'BASES DE DATOS',
  is_public: true,
  time_remaining: '04:12',
  room_name: 'Aula #234',
  description: 'Repaso de SQL para el parcial',
  status: 'Estudiando',
  current_users: 4,
  max_users: 8,
  theme: 'primary',
  ...extra,
});

describe('RoomCard', () => {
  it('muestra asignatura, nombre, descripción, tiempo y ocupación', () => {
    render(<RoomCard room={sala()} />);
    expect(screen.getByText('BASES DE DATOS')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Aula #234' })).toBeTruthy();
    expect(screen.getByText('Repaso de SQL para el parcial')).toBeTruthy();
    expect(screen.getByText('04:12')).toBeTruthy();
    expect(screen.getByText('4/8')).toBeTruthy();
  });

  it('una sala pública se etiqueta "Pública"', () => {
    render(<RoomCard room={sala({ is_public: true })} />);
    expect(screen.getByText('Pública')).toBeTruthy();
    expect(screen.queryByText('Privada')).toBeNull();
  });

  it('una sala privada se etiqueta "Privada"', () => {
    render(<RoomCard room={sala({ is_public: false })} />);
    expect(screen.getByText('Privada')).toBeTruthy();
    expect(screen.queryByText('Pública')).toBeNull();
  });

  it('estudiando: indica el tiempo para el descanso y estado en rosa', () => {
    render(<RoomCard room={sala({ status: 'Estudiando' })} />);
    expect(screen.getByText('para el descanso')).toBeTruthy();
    expect(screen.getByText('Estudiando').className).toContain('bg-rose-100');
  });

  it('descansando: indica el tiempo para volver al estudio y estado en verde', () => {
    render(<RoomCard room={sala({ status: 'Descansando' })} />);
    expect(screen.getByText('para volver al estudio')).toBeTruthy();
    expect(screen.getByText('Descansando').className).toContain('bg-emerald-100');
  });

  it('el tema "accent" pinta la cabecera con el color de acento y "primary" con el primario', () => {
    const { container, rerender } = render(<RoomCard room={sala({ theme: 'accent' })} />);
    expect(container.querySelector('.bg-accent.p-5')).not.toBeNull();
    rerender(<RoomCard room={sala({ theme: 'primary' })} />);
    expect(container.querySelector('.bg-primary.p-5')).not.toBeNull();
    expect(container.querySelector('.bg-accent.p-5')).toBeNull();
  });
});
