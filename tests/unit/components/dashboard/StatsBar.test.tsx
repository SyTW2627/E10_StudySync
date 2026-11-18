// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import StatsBar from '@/components/dashboard/StatsBar';

describe('StatsBar', () => {
  it('muestra las horas de la semana con su comparativa', () => {
    render(<StatsBar />);
    expect(screen.getByText('Horas esta semana')).toBeTruthy();
    expect(screen.getByText('12,5 h')).toBeTruthy();
    expect(screen.getByText('+3,2 h vs. la anterior')).toBeTruthy();
  });

  it('muestra la racha de estudio y el récord', () => {
    render(<StatsBar />);
    expect(screen.getByText('Racha de estudio')).toBeTruthy();
    expect(screen.getByText('5 días')).toBeTruthy();
    expect(screen.getByText('Tu récord: 9 días')).toBeTruthy();
  });

  it('muestra los pomodoros completados', () => {
    render(<StatsBar />);
    expect(screen.getByText('Pomodoros completados')).toBeTruthy();
    expect(screen.getByText('18')).toBeTruthy();
    expect(screen.getByText('Esta semana')).toBeTruthy();
  });
});
