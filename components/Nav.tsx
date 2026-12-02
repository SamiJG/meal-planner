import Link from 'next/link'

const links = [
  { key: 'week', href: '/', label: 'This week' },
  { key: 'calendar', href: '/calendar', label: 'Calendar' },
  { key: 'family', href: '/family', label: 'Family' },
  { key: 'meals', href: '/meals', label: 'Meals' },
] as const

interface NavProps {
  current: (typeof links)[number]['key']
}

export default function Nav({ current }: NavProps) {
  return (
    <nav aria-label="Main" className="flex gap-4">
      {links.map((link) => (
        <Link
          key={link.key}
          href={link.href}
          aria-current={link.key === current ? 'page' : undefined}
          className={
            link.key === current
              ? 'font-semibold text-green-700 underline'
              : 'text-gray-600 hover:text-gray-900'
          }
        >
          {link.label}
        </Link>
      ))}
    </nav>
  )
}
