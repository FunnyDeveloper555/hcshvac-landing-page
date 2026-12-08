import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  companyName?: string; vendorName?: string; accountNumber?: string
  requesterName?: string; requesterPhone?: string; requesterEmail?: string
  equipmentType?: string; locationType?: string; ticketNumber?: string
  partLines?: string[]; link?: string
}

const text = { fontSize: '14px', color: '#1f2937', lineHeight: '22px', margin: '0 0 4px' }

const SourcingPaRequest = (p: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`Price & availability request from ${p.companyName || 'HCS HVAC'}`}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <Container style={{ maxWidth: '600px', margin: '0 auto', padding: '32px 24px' }}>
        <Heading style={{ fontSize: '20px', color: '#0c2340', margin: '0 0 14px' }}>Sourcing Price and Availability</Heading>
        <Text style={text}><b>Account Name:</b> {p.companyName}</Text>
        {p.accountNumber && <Text style={text}><b>Account Number:</b> {p.accountNumber}</Text>}
        <Text style={text}><b>Per:</b> {[p.requesterName, p.requesterPhone, p.requesterEmail].filter(Boolean).join(' · ')}</Text>
        <Hr style={{ borderColor: '#e5e7eb', margin: '14px 0' }} />
        <Text style={text}><b>Re:</b> Repair Part{p.ticketNumber ? ` (ticket ${p.ticketNumber})` : ''}</Text>
        {p.equipmentType && <Text style={text}><b>Equipment Type:</b> {p.equipmentType}</Text>}
        {p.locationType && <Text style={text}><b>Location Type:</b> {p.locationType}</Text>}
        <Section style={{ backgroundColor: '#f5f7fa', borderLeft: '4px solid #0c2340', padding: '12px 16px', margin: '14px 0', borderRadius: '4px' }}>
          {p.vendorName && <Text style={{ ...text, fontWeight: 700, textTransform: 'uppercase' as const }}>{p.vendorName}</Text>}
          {(p.partLines || []).map((l, i) => <Text key={i} style={text}>{l}</Text>)}
        </Section>
        {p.link && (
          <Section style={{ textAlign: 'center' as const, margin: '18px 0' }}>
            <Button href={p.link} style={{ backgroundColor: '#0c2340', color: '#ffffff', padding: '12px 22px', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold' as const, textDecoration: 'none' }}>Click to respond</Button>
          </Section>
        )}
        <Text style={{ ...text, color: '#6b7280' }}>The button opens a short form for stock, cost and other branches. You can also reply to this email.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: SourcingPaRequest,
  subject: (d: Record<string, any>) => `Price & Availability Request – ${d?.companyName || 'HCS HVAC'}`,
  displayName: 'Vendor price & availability (repair part)',
  previewData: {
    companyName: 'Home Comfort Suppliers Inc.', vendorName: 'Johnstone Supply (Joliet)', accountNumber: '464364',
    requesterName: 'Trey Durden', requesterPhone: '630-361-7434', requesterEmail: 'trey.d@hcshvac.com',
    equipmentType: 'Air Conditioning', locationType: 'Residential', ticketNumber: 'BCJ-RES-123',
    partLines: ['Item Name: Titan PRO Motor Run Capacitor Oval', 'Brand Name: TITAN', 'SKU: G36-263', "SPEC's: 7.5 MFD · Oval"],
    link: 'https://hcshvac.com/ticket/SPA/00000000-0000-0000-0000-000000000000',
  },
} satisfies TemplateEntry
