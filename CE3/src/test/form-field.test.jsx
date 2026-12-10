import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FormField, Input } from '../components/ui'

describe('FormField', () => {
  it('connects field errors to controls, including controls inside wrappers', () => {
    render(
      <FormField id="item-name" label="Item name" error="Enter an item name.">
        <div>
          <Input />
        </div>
      </FormField>,
    )

    const input = screen.getByRole('textbox', { name: 'Item name' })
    expect(input).toHaveAttribute('id', 'item-name')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-describedby', 'item-name-error')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an item name.')
  })
})
