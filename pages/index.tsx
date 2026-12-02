import Head from 'next/head'
import Nav from '@/components/Nav'
import WeekMenu from '@/components/WeekMenu'

export default function Home() {
  return (
    <>
      <Head>
        <title>Family Meal Planner</title>
        <meta
          name="description"
          content="Plan meals for the whole family, then do the weekly shop"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center gap-8 p-8 pt-8">
        <Nav current="week" />
        <header className="text-center">
          <h1 className="text-4xl font-bold text-gray-900">
            Family Meal Planner
          </h1>
        </header>
        <WeekMenu />
      </main>
    </>
  )
}
