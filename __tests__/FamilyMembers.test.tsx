import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FamilyMembers from '@/components/FamilyMembers'

const fetchMock = jest.fn()

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock
})

describe('FamilyMembers', () => {
  it('lists members loaded from the API', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse([
        { id: '1', name: 'Sami' },
        { id: '2', name: 'Alex' },
      ])
    )

    render(<FamilyMembers />)

    expect(await screen.findByText('Sami')).toBeInTheDocument()
    expect(screen.getByText('Alex')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/members')
  })

  it('shows a message when there are no members yet', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]))

    render(<FamilyMembers />)

    expect(
      await screen.findByText(/no family members yet/i)
    ).toBeInTheDocument()
  })

  it('shows an error when members cannot be loaded', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: 'Internal server error' }, 500)
    )

    render(<FamilyMembers />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Internal server error'
    )
  })

  it('adds a member and clears the input', async () => {
    const user = userEvent.setup()
    fetchMock
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ id: '3', name: 'Priya' }, 201))
    render(<FamilyMembers />)
    await screen.findByText(/no family members yet/i)

    await user.type(screen.getByLabelText(/name/i), 'Priya')
    await user.click(screen.getByRole('button', { name: /add member/i }))

    expect(await screen.findByText('Priya')).toBeInTheDocument()
    expect(screen.getByLabelText(/name/i)).toHaveValue('')
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/members',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'Priya' }),
      })
    )
  })

  it('keeps what was typed and shows the error when adding fails', async () => {
    const user = userEvent.setup()
    fetchMock
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(
        jsonResponse({ error: 'Internal server error' }, 500)
      )
    render(<FamilyMembers />)
    await screen.findByText(/no family members yet/i)

    await user.type(screen.getByLabelText(/name/i), 'Priya')
    await user.click(screen.getByRole('button', { name: /add member/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Internal server error'
    )
    expect(screen.getByLabelText(/name/i)).toHaveValue('Priya')
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('disables the add button until a name is entered', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValueOnce(jsonResponse([]))
    render(<FamilyMembers />)
    await screen.findByText(/no family members yet/i)

    const button = screen.getByRole('button', { name: /add member/i })
    expect(button).toBeDisabled()

    await user.type(screen.getByLabelText(/name/i), '   ')
    expect(button).toBeDisabled()

    await user.type(screen.getByLabelText(/name/i), 'Priya')
    expect(button).toBeEnabled()
  })

  describe('editing', () => {
    async function renderWithSami() {
      fetchMock.mockResolvedValueOnce(jsonResponse([{ id: '1', name: 'Sami' }]))
      render(<FamilyMembers />)
      await screen.findByText('Sami')
    }

    it('renames a member', async () => {
      const user = userEvent.setup()
      await renderWithSami()
      fetchMock.mockResolvedValueOnce(jsonResponse({ id: '1', name: 'Samir' }))

      await user.click(screen.getByRole('button', { name: 'Edit Sami' }))
      const input = screen.getByLabelText('Edit name for Sami')
      await user.clear(input)
      await user.type(input, 'Samir')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText('Samir')).toBeInTheDocument()
      expect(screen.queryByText('Sami')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
      expect(fetchMock).toHaveBeenLastCalledWith(
        '/api/members/1',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ name: 'Samir' }),
        })
      )
    })

    it('starts with the current name filled in', async () => {
      const user = userEvent.setup()
      await renderWithSami()

      await user.click(screen.getByRole('button', { name: 'Edit Sami' }))

      expect(screen.getByLabelText('Edit name for Sami')).toHaveValue('Sami')
    })

    it('cancel leaves the name alone and makes no request', async () => {
      const user = userEvent.setup()
      await renderWithSami()

      await user.click(screen.getByRole('button', { name: 'Edit Sami' }))
      await user.type(screen.getByLabelText('Edit name for Sami'), 'zzz')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(screen.getByText('Sami')).toBeInTheDocument()
      expect(fetchMock).toHaveBeenCalledTimes(1) // just the initial load
    })

    it('pressing Escape cancels the edit', async () => {
      const user = userEvent.setup()
      await renderWithSami()

      await user.click(screen.getByRole('button', { name: 'Edit Sami' }))
      await user.keyboard('{Escape}')

      expect(screen.getByText('Sami')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    })

    it('saving an unchanged name makes no request', async () => {
      const user = userEvent.setup()
      await renderWithSami()

      await user.click(screen.getByRole('button', { name: 'Edit Sami' }))
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(screen.getByText('Sami')).toBeInTheDocument()
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('disables Save when the name is cleared', async () => {
      const user = userEvent.setup()
      await renderWithSami()

      await user.click(screen.getByRole('button', { name: 'Edit Sami' }))
      await user.clear(screen.getByLabelText('Edit name for Sami'))

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    })

    it('stays in edit mode and shows the error when saving fails', async () => {
      const user = userEvent.setup()
      await renderWithSami()
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ error: 'Internal server error' }, 500)
      )

      await user.click(screen.getByRole('button', { name: 'Edit Sami' }))
      const input = screen.getByLabelText('Edit name for Sami')
      await user.clear(input)
      await user.type(input, 'Samir')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Internal server error'
      )
      expect(screen.getByLabelText('Edit name for Sami')).toHaveValue('Samir')
    })
  })

  describe('removing', () => {
    async function renderWithTwoMembers() {
      fetchMock.mockResolvedValueOnce(
        jsonResponse([
          { id: '1', name: 'Sami' },
          { id: '2', name: 'Alex' },
        ])
      )
      render(<FamilyMembers />)
      await screen.findByText('Sami')
    }

    it('removes a member', async () => {
      const user = userEvent.setup()
      await renderWithTwoMembers()
      fetchMock.mockResolvedValueOnce(jsonResponse(null, 204))

      await user.click(screen.getByRole('button', { name: 'Remove Sami' }))

      await waitFor(() =>
        expect(screen.queryByText('Sami')).not.toBeInTheDocument()
      )
      expect(screen.getByText('Alex')).toBeInTheDocument()
      expect(fetchMock).toHaveBeenLastCalledWith('/api/members/1', {
        method: 'DELETE',
      })
    })

    it('shows the empty message after removing the last member', async () => {
      const user = userEvent.setup()
      fetchMock.mockResolvedValueOnce(jsonResponse([{ id: '1', name: 'Sami' }]))
      render(<FamilyMembers />)
      await screen.findByText('Sami')
      fetchMock.mockResolvedValueOnce(jsonResponse(null, 204))

      await user.click(screen.getByRole('button', { name: 'Remove Sami' }))

      expect(
        await screen.findByText(/no family members yet/i)
      ).toBeInTheDocument()
    })

    it('keeps the member and shows the error when removing fails', async () => {
      const user = userEvent.setup()
      await renderWithTwoMembers()
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ error: 'Member not found' }, 404)
      )

      await user.click(screen.getByRole('button', { name: 'Remove Sami' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Member not found'
      )
      expect(screen.getByText('Sami')).toBeInTheDocument()
    })
  })
})
