import { ArrowLeft, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button.jsx'
import { EmptyState } from '../components/ui/Feedback.jsx'

export function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <EmptyState
      icon={Search}
      title="We can’t find that page"
      action={
        <>
          <Button icon={ArrowLeft} onClick={() => navigate(-1)}>
            Go back
          </Button>
          <Button variant="primary" to="/">
            See repair prices
          </Button>
        </>
      }
    >
      The link may be old or mistyped. If you’re looking for a repair, track it with your reference number.
    </EmptyState>
  )
}
