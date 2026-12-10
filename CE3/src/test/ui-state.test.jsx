import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LoadingState, Modal } from '../components/ui'

describe('shared status and dialog components', () => {
  it('announces loading updates politely', () => {
    render(<LoadingState>Loading reports…</LoadingState>)
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByRole('status')).toHaveAttribute('aria-atomic', 'true')
  })

  it('labels the modal from its heading and closes on Escape', () => {
    const close = vi.fn()
    render(<Modal title="CampusFind Menu" close={close}>Menu contents</Modal>)

    const dialog = screen.getByRole('dialog', { name: 'CampusFind Menu' })
    expect(dialog).toHaveAttribute('aria-labelledby')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(close).toHaveBeenCalledOnce()
  })

  it('closes on backdrop clicks but keeps clicks inside the dialog open', () => {
    const close = vi.fn()
    render(<Modal title="Confirm action" close={close}><p>Dialog contents</p></Modal>)

    const dialog = screen.getByRole('dialog', { name: 'Confirm action' })
    fireEvent.click(screen.getByText('Dialog contents'))
    expect(close).not.toHaveBeenCalled()

    fireEvent.click(dialog)
    expect(close).toHaveBeenCalledOnce()
  })
})
