// @ts-nocheck
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MCQOption from '../../Options/MCQOption'
import type { Question } from '@/types/types'

vi.mock('@/helpers/regexHelpers', () => ({
  replaceLatexWithEquations: (html: string) => html,
}))

const baseOptions: Question['options'] = [
  { id: 'A', value: 'Option A' },
  { id: 'B', value: 'Option B' },
  { id: 'C', value: 'Option C' },
]

describe('MCQOption', () => {
  it('renders options and selects one, calling onChange', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    function TestComponent() {
      const [val, setVal] = React.useState('');
      return (
        <MCQOption
          id="Q1"
          options={baseOptions}
          value={val}
          onChange={(v) => {
            handleChange(v);
            setVal(v);
          }}
          disabled={false}
        />
      );
    }

    render(<TestComponent />)

    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)

    await user.click(radios[1])

    expect(handleChange).toHaveBeenCalledTimes(1)
    expect(handleChange).toHaveBeenCalledWith('Q1-B')

    expect(radios[1].getAttribute('aria-checked')).toBe('true')
  })

  it('disables radios when disabled=true and preserves value from props', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    render(
      <MCQOption
        id="Q2"
        options={baseOptions}
        value="Q2-A"
        onChange={handleChange}
        disabled={true}
      />
    )

    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)

    radios.forEach((r: HTMLElement) => expect(r).toBeDisabled())

    const selected = radios.find((r: HTMLElement) => r.getAttribute('value') === 'Q2-A')
    expect(selected).toBeDefined()

    await user.click(radios[2])
    expect(handleChange).not.toHaveBeenCalled()
  })
})
