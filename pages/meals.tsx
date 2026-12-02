import Head from 'next/head'
import Meals from '@/components/Meals'
import Nav from '@/components/Nav'

export default function MealsPage() {
  return (
    <>
      <Head>
        <title>Meals | Family Meal Planner</title>
        <meta
          name="description"
          content="Add the meals you cook and say who in the family likes each one"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center gap-10 p-8 pt-8">
        <Nav current="meals" />
        <header className="text-center">
          <h1 className="text-4xl font-bold text-gray-900">Meals</h1>
          <p className="mt-4 text-lg text-gray-600">
            Add the meals you cook and tick who likes each one.
          </p>
        </header>
        <Meals />
      </main>
    </>
  )
}
