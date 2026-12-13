import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PageContainer } from './PageContainer'

describe('PageContainer', () => {
  it('renders its children', () => {
    render(
      <PageContainer>
        <h1>Upcoming events</h1>
      </PageContainer>,
    )

    expect(
      screen.getByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('supports multiple children', () => {
    render(
      <PageContainer>
        <h1>Upcoming events</h1>
        <p>Discover your next experience.</p>
      </PageContainer>,
    )

    expect(
      screen.getByRole('heading'),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Discover your next experience.'),
    ).toBeInTheDocument()
  })

  it('supports additional class names', () => {
    const { container } = render(
      <PageContainer className="custom-container">
        Content
      </PageContainer>,
    )

    expect(
      container.firstElementChild,
    ).toHaveClass('custom-container')
  })

  it('uses the standard content width by default', () => {
    const { container } = render(
      <PageContainer>Content</PageContainer>,
    )

    expect(
      container.firstElementChild,
    ).toHaveClass('max-w-7xl')
  })

  it('supports a narrow content width', () => {
    const { container } = render(
      <PageContainer size="narrow">
        Content
      </PageContainer>,
    )

    expect(
      container.firstElementChild,
    ).toHaveClass('max-w-3xl')
  })

  it('supports full-width content', () => {
    const { container } = render(
      <PageContainer size="full">
        Content
      </PageContainer>,
    )

    expect(
      container.firstElementChild,
    ).toHaveClass('max-w-none')
  })

  it('provides responsive horizontal padding', () => {
    const { container } = render(
      <PageContainer>Content</PageContainer>,
    )

    expect(
      container.firstElementChild,
    ).toHaveClass('px-4', 'sm:px-6', 'lg:px-8')
  })

  it('centers its content horizontally', () => {
    const { container } = render(
      <PageContainer>Content</PageContainer>,
    )

    expect(
      container.firstElementChild,
    ).toHaveClass('mx-auto')
  })

  it('does not introduce a duplicate main landmark', () => {
    render(
      <main>
        <PageContainer>Content</PageContainer>
      </main>,
    )

    expect(
      screen.getAllByRole('main'),
    ).toHaveLength(1)
  })

  it('forwards native container attributes', () => {
    render(
      <PageContainer
        id="event-results"
        data-testid="results-container"
      >
        Content
      </PageContainer>,
    )

    expect(
      screen.getByTestId('results-container'),
    ).toHaveAttribute('id', 'event-results')
  })
})
