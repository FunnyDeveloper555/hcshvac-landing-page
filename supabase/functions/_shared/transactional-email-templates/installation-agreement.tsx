import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const PARENT_COMPANY = 'Home Comfort Suppliers Inc.'

interface Props {
  customerName?: string
  companyName?: string
  companyPhone?: string
  agreementNumber?: string
  estimateNumber?: string
  startDate?: string
  startTime?: string
  completionDate?: string
  address?: string
  installers?: string[]
  manufacturers?: { name: string; warranty_url?: string | null }[]
  closingStatement?: string
  link?: string
}

const InstallationAgreement = (p: Props) => {
  const company = p.companyName || PARENT_COMPANY
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Your New Installation Agreement from {company}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>Your New Installation Agreement</Heading>
          <Text style={text}>{p.customerName ? `Hi ${p.customerName},` : 'Hi there,'}</Text>
          <Text style={text}>
            {company} has prepared the agreement for your new installation. Please review it and sign it so we can
            confirm your installation date.
          </Text>

          <Section style={infoBox}>
            {p.agreementNumber && (<><Text style={infoLabel}>Agreement ID #</Text><Text style={infoValue}>{p.agreementNumber}</Text></>)}
            {p.estimateNumber && (<><Text style={infoLabel}>Bid/Estimate ID #</Text><Text style={infoValue}>{p.estimateNumber}</Text></>)}
            {p.startDate && (<><Text style={infoLabel}>Tentative start</Text><Text style={infoValue}>{[p.startDate, p.startTime].filter(Boolean).join(', ')}</Text></>)}
            {p.completionDate && (<><Text style={infoLabel}>Expected completion</Text><Text style={infoValue}>{p.completionDate}</Text></>)}
            {p.address && (<><Text style={infoLabel}>Installation address</Text><Text style={infoValue}>{p.address}</Text></>)}
            {p.installers && p.installers.length > 0 && (<><Text style={infoLabel}>Your installers</Text><Text style={infoValue}>{p.installers.join(', ')}</Text></>)}
          </Section>

          {p.link && (
            <Section style={{ textAlign: 'center' as const, margin: '8px 0 20px' }}>
              <Button href={p.link} style={button}>Review &amp; sign the agreement</Button>
            </Section>
          )}

          {p.manufacturers && p.manufacturers.some((m) => m.warranty_url) && (
            <>
              <Text style={{ ...text, fontWeight: 'bold' as const, marginBottom: '6px' }}>Manufacturer warranty registration</Text>
              {p.manufacturers.filter((m) => m.warranty_url).map((m) => (
                <Text key={m.name} style={{ ...text, margin: '0 0 6px' }}>
                  {m.name}: <Link href={m.warranty_url!} style={{ color: '#0c2340' }}>{m.warranty_url}</Link>
                </Text>
              ))}
            </>
          )}

          {p.closingStatement && <Text style={{ ...text, marginTop: '16px' }}>{p.closingStatement}</Text>}

          <Text style={text}>
            {p.companyPhone ? `Questions? Call us at ${p.companyPhone} or reply to this email.` : 'Questions? Just reply to this email.'}
          </Text>
          <Hr style={hr} />
          <Text style={signature}>HCS Inc.<br />{company}</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: InstallationAgreement,
  subject: (data: Record<string, any>) => `New Installation Agreement — ${data?.companyName || PARENT_COMPANY}`,
  displayName: 'New Installation Agreement',
  previewData: {
    customerName: 'Thomas Anderson',
    companyName: 'Best Comfort HVAC',
    companyPhone: '(815) 555-0100',
    agreementNumber: 'BCJ-AGR260001',
    estimateNumber: 'EST-2026-0004',
    startDate: 'December 10, 2026',
    startTime: '8 AM to 10 AM',
    completionDate: 'December 11, 2026',
    address: '1714 Western Ave, Joliet, IL 60435',
    installers: ['Trey', 'Brian'],
    manufacturers: [{ name: 'Bryant', warranty_url: 'https://www.bryant.com/en/us/service-support/product-registration/' }],
    closingStatement: 'Thank you for choosing us.',
    link: 'https://hcshvac.com/agreement/00000000-0000-0000-0000-000000000000',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif' }
const container = { maxWidth: '560px', margin: '0 auto', padding: '32px 24px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: '#0c2340', margin: '0 0 20px', lineHeight: '1.3' }
const infoBox = { backgroundColor: '#f5f7fa', borderLeft: '4px solid #0c2340', padding: '12px 16px', margin: '0 0 16px', borderRadius: '4px' }
const infoLabel = { fontSize: '11px', textTransform: 'uppercase' as const, color: '#6b7280', letterSpacing: '0.5px', margin: '8px 0 2px' }
const infoValue = { fontSize: '15px', fontWeight: '600' as const, color: '#0c2340', margin: '0' }
const text = { fontSize: '14px', color: '#374151', lineHeight: '1.6', margin: '0 0 16px' }
const button = { backgroundColor: '#0c2340', color: '#ffffff', padding: '12px 22px', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold' as const, textDecoration: 'none' }
const hr = { borderColor: '#e5e7eb', margin: '24px 0' }
const signature = { fontSize: '14px', color: '#0c2340', fontWeight: '600' as const, lineHeight: '1.5', margin: '8px 0 0' }
