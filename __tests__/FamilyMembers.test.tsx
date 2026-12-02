import { render, screen } from '@testing-library/react'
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
})
