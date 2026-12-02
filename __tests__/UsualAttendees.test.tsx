import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import UsualAttendees from '@/components/UsualAttendees'

const fetchMock = jest.fn()

function jsonResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}
const serverError = () => jsonResponse({ error: 'Internal server error' }, 500)

const members = [
  { id: 'm1', name: 'Steve' },
  { id: 'm2', name: 'Albie' },
]

function mockApi({
  usual = [] as string[],
  put = (body: { memberIds: string[] }) => jsonResponse({ memberIds: body.memberIds }),
  memberList = members as unknown[],
} = {}) {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url === '/api/members') return jsonResponse(memberList)
    if (url === '/api/attendance-default' && init?.method === 'PUT') {
      return put(JSON.parse(String(init.body)))
    }
    if (url === '/api/attendance-default') return jsonResponse({ memberIds: usual })
    throw new Error(`Unexpected request: ${url}`)
  })
}

const box = (name: string) => screen.getByRole('checkbox', { name: `${name} is usually in for dinner` })

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock
})

describe('UsualAttendees', () => {
  it('shows a tickbox for each family member, ticked for the usual ones', async () => {
    mockApi({ usual: ['m1', 'm2'] })
    render(<UsualAttendees />)

    expect(await screen.findByRole('heading', { name: 'Usually in for dinner' })).toBeInTheDocument()
    expect(box('Steve')).toBeChecked()
    expect(box('Albie')).toBeChecked()
  })

  it('starts with nobody ticked', async () => {
    mockApi()
    render(<UsualAttendees />)
    await screen.findByRole('heading', { name: 'Usually in for dinner' })

    expect(box('Steve')).not.toBeChecked()
    expect(box('Albie')).not.toBeChecked()
  })

  it('saves who is usually in when someone is ticked or unticked', async () => {
    mockApi({ usual: ['m1'] })
    const user = userEvent.setup()
    render(<UsualAttendees />)
    await screen.findByRole('heading', { name: 'Usually in for dinner' })

    await user.click(box('Albie'))
    await waitFor(() => expect(box('Albie')).toBeChecked())
    await user.click(box('Steve'))

    await waitFor(() => expect(box('Steve')).not.toBeChecked())
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/attendance-default',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ memberIds: ['m1', 'm2'] }) })
    )
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/attendance-default',
      expect.objectContaining({ body: JSON.stringify({ memberIds: ['m2'] }) })
    )
  })

  it('puts it back and shows the error when saving fails', async () => {
    mockApi({ put: () => serverError() })
    const user = userEvent.setup()
    render(<UsualAttendees />)
    await screen.findByRole('heading', { name: 'Usually in for dinner' })

    await user.click(box('Steve'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(box('Steve')).not.toBeChecked()
  })

  it('skips people who are no longer family members', async () => {
    mockApi({ usual: ['gone', 'm2'] })
    render(<UsualAttendees />)
    await screen.findByRole('heading', { name: 'Usually in for dinner' })

    expect(box('Albie')).toBeChecked()
    expect(box('Steve')).not.toBeChecked()
  })

  it('shows nothing until there are family members', async () => {
    mockApi({ memberList: [] })
    const { container } = render(<UsualAttendees />)

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/attendance-default'))
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(container).toBeEmptyDOMElement()
  })

  it('shows an error when it cannot be loaded', async () => {
    fetchMock.mockImplementation(async () => serverError())
    render(<UsualAttendees />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
  })
})
