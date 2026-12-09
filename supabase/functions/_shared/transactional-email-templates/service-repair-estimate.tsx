import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Opt { title: string; items: string[]; total: string }
interface Props {
  kind?: string
  customerName?: string; companyName?: string; companyPhone?: string; estimateNumber?: string
  ticketNumber?: string; providedBy?: string; options?: Opt[]; deposit?: string; link?: string
}

const text = { fontSize: '14px', color: '#374151', lineHeight: '1.6', margin: '0 0 14px' }
const small = { fontSize: '13px', color: '#4b5563', margin: '2px 0' }

const ServiceRepairEstimate = (p: Props) => {
  const company = p.companyName || 'Home Comfort Suppliers Inc.'
  const options = p.options || []
  const install = p.kind === 'installation'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Your {install ? 'installation' : 'service repair'} estimate from {company}</Preview>
      <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif' }}>
        <Container style={{ maxWidth: '600px', margin: '0 auto', padding: '32px 24px' }}>
          <Heading style={{ fontSize: '22px', color: '#0c2340', margin: '0 0 16px' }}>{install ? 'Installation Estimate' : 'Service Repair Estimate'} {p.estimateNumber || ''}</Heading>
          <Text style={text}>{p.customerName ? `Hi ${p.customerName},` : 'Hi there,'}</Text>
          <Text style={text}>
            {company} has prepared your {install ? 'installation' : 'repair'} estimate{p.providedBy ? `, provided by ${p.providedBy}` : ''}.
            {options.length > 1 ? ' You have a choice of options:' : ''}
          </Text>
          {options.map((o, i) => (
            <React.Fragment key={i}>
              {i > 0 && <Text style={{ ...small, textAlign: 'center' as const, fontWeight: 700, color: '#b91c1c' }}>OR</Text>}
              <Section style={{ border: '1px solid #e5e7eb', borderRadius: '6px', padding: '12px 14px', margin: '6px 0 10px' }}>
                <Text style={{ ...small, fontWeight: 700, color: '#0c2340' }}>{o.title}</Text>
                {o.items.map((it, j) => <Text key={j} style={small}>• {it}</Text>)}
                <Text style={{ fontSize: '15px', fontWeight: 700, color: '#0c2340', margin: '8px 0 0' }}>{o.total}</Text>
              </Section>
            </React.Fragment>
          ))}
          {p.deposit && <Text style={text}>Deposit: <b>{p.deposit}</b></Text>}
          {p.link && (
            <Section style={{ textAlign: 'center' as const, margin: '12px 0 20px' }}>
              <Button href={p.link} style={{ backgroundColor: '#0c2340', color: '#ffffff', padding: '12px 22px', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold' as const, textDecoration: 'none' }}>View the full estimate</Button>
            </Section>
          )}
          <Text style={text}>{p.companyPhone ? `Questions? Call us at ${p.companyPhone} or reply to this email.` : 'Questions? Just reply to this email.'}</Text>
          <Hr style={{ borderColor: '#e5e7eb', margin: '20px 0' }} />
          <Text style={{ fontSize: '14px', color: '#0c2340', fontWeight: 600, margin: 0 }}>HCS Inc.<br />{company}</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: ServiceRepairEstimate,
  subject: (d: Record<string, any>) => `Your ${d?.kind === 'installation' ? 'installation' : 'service repair'} estimate${d?.estimateNumber ? ` ${d.estimateNumber}` : ''} — ${d?.companyName || 'Home Comfort Suppliers Inc.'}`,
  displayName: 'Service Repair Estimate',
  previewData: {
    customerName: 'Dean Hambry', companyName: 'Best Comfort HVAC', companyPhone: '(815) 555-0100', estimateNumber: 'BCJ-SRE260001', providedBy: 'Trey D.',
    options: [
      { title: 'Individual Line Item Estimate', items: ['1 × Flame Sensor — OEM Flame Sensor Trane/American Standard'], total: '$189.00' },
      { title: '2 Part Repair Bundle', items: ['1 × Flame Sensor (included)', '1 × Ignitor (included)', 'Flat Rate Bundled Labor Included'], total: '$389.00' },
    ],
    deposit: '$100.00', link: 'https://hcshvac.com/service-estimate/00000000-0000-0000-0000-000000000000',
  },
} satisfies TemplateEntry
