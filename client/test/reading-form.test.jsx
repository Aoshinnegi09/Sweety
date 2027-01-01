import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import ReadingForm from '../src/ReadingForm.jsx';

function mount(overrides = {}) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  render(
    <ReadingForm
      initialDate="2026-10-15"
      initialSlot="lunch"
      today="2026-10-15"
      onSave={onSave}
      onClose={onClose}
      {...overrides}
    />
  );
  return { user: userEvent.setup(), onSave, onClose };
}

describe('reading form', () => {
  it('shows required value error and does not submit', async () => {
    const { user, onSave } = mount();
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onSave).not.toHaveBeenCalled();
  });
  it('rejects a decimal and sends valid integer after correction', async () => {
    const { user, onSave } = mount();
    const input = screen.getByLabelText('Glucose value');
    await user.type(input, '125.5');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(screen.getByRole('alert')).toHaveTextContent('whole number between 40 and 600');
    await user.clear(input);
    await user.type(input, '125');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(onSave).toHaveBeenCalledWith({ date: '2026-10-15', slot: 'lunch', value: 125 });
  });
  it('displays duplicate-slot server error without discarding input', async () => {
    const onSave = vi.fn().mockRejectedValue(
      Object.assign(new Error('You already have an After lunch reading for this date.'), {
        field: 'slot'
      })
    );
    const { user } = mount({ onSave });
    await user.type(screen.getByLabelText('Glucose value'), '120');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already have an After lunch reading'
    );
    expect(screen.getByLabelText('Glucose value')).toHaveValue('120');
    expect(screen.getByLabelText('Time slot')).toHaveAttribute('aria-invalid', 'true');
  });
  it('prefills editing and supports cancel', async () => {
    const { user, onClose } = mount({
      reading: { id: 5, date: '2026-10-14', slot: 'dinner', value: 150 }
    });
    expect(screen.getByLabelText('Glucose value')).toHaveValue('150');
    expect(screen.getByLabelText('Time slot')).toHaveValue('dinner');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
