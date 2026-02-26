'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useRAGKnowledgeBase } from '@/lib/ragKnowledgeBase'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  FiPhone, FiPhoneOff, FiMic, FiMicOff, FiSearch, FiUpload,
  FiTrash2, FiClock, FiCheckCircle, FiAlertTriangle, FiActivity,
  FiBarChart2, FiDatabase, FiMessageSquare, FiSend, FiArrowUp,
  FiArrowDown, FiLink, FiFile, FiRefreshCw, FiChevronRight,
  FiHeadphones, FiGlobe, FiTag, FiLoader
} from 'react-icons/fi'

// ── Agent IDs ──
const VOICE_AGENT_ID = '699fe9ccc9a21920fe894894'
const TICKET_AGENT_ID = '699fe9df6a8736cf5c88285f'
const ANALYTICS_AGENT_ID = '699fe9cd60c6ee660b2b0c76'

// ── RAG IDs ──
const RAG_ID_SUPPORT = '699fe9a2f572c99c0ffb75b6'
const RAG_ID_CALL_HISTORY = '699fe9a200c2d274880efcad'

// ── Types ──
interface TranscriptMessage {
  speaker: 'customer' | 'agent'
  text: string
  timestamp: string
}

interface TicketDetails {
  ticket_subject: string
  ticket_priority: string
  ticket_category: string
  ticket_description: string
  customer_info: string
  steps_attempted: string
  recommended_actions: string
  status: string
}

interface CallRecord {
  id: string
  caller: string
  callerPhone: string
  dateTime: string
  duration: number
  category: string
  status: 'resolved' | 'escalated' | 'in-progress'
  severity: string
  transcript: TranscriptMessage[]
  stepsAttempted: string
  summary: string
  ticketCreated: boolean
  ticketDetails?: TicketDetails
}

interface AnalyticsChatMessage {
  role: 'user' | 'agent'
  content: string
  data?: {
    answer?: string
    key_metrics?: string
    trends?: string
    recommendations?: string
    data_period?: string
  }
}

// ── Demo Data ──
function generateDemoData(): CallRecord[] {
  return [
    {
      id: 'call-001',
      caller: 'Sarah Chen',
      callerPhone: '+1 (555) 234-5678',
      dateTime: '2026-02-26T09:15:00Z',
      duration: 342,
      category: 'billing',
      status: 'resolved',
      severity: 'medium',
      transcript: [
        { speaker: 'agent', text: 'Thank you for calling VoiceDesk support. How can I help you today?', timestamp: '09:15:02' },
        { speaker: 'customer', text: 'Hi, I was charged twice for my subscription last month. I need a refund for the duplicate charge.', timestamp: '09:15:15' },
        { speaker: 'agent', text: 'I understand how frustrating that must be. Let me look into your account right away. Can you confirm the email on your account?', timestamp: '09:15:28' },
        { speaker: 'customer', text: 'Sure, it is sarah.chen@email.com.', timestamp: '09:15:38' },
        { speaker: 'agent', text: 'I can see the duplicate charge of $29.99. I have initiated a refund which should appear in 3-5 business days. Is there anything else I can help with?', timestamp: '09:16:10' },
        { speaker: 'customer', text: 'No, that is great. Thank you for resolving this so quickly!', timestamp: '09:16:22' },
      ],
      stepsAttempted: 'Verified account, identified duplicate charge, initiated refund of $29.99',
      summary: 'Customer reported duplicate billing charge. Verified account and processed refund of $29.99. Issue resolved.',
      ticketCreated: false,
    },
    {
      id: 'call-002',
      caller: 'Michael Torres',
      callerPhone: '+1 (555) 876-1234',
      dateTime: '2026-02-26T10:30:00Z',
      duration: 528,
      category: 'technical',
      status: 'escalated',
      severity: 'high',
      transcript: [
        { speaker: 'agent', text: 'Welcome to VoiceDesk support. What issue are you experiencing today?', timestamp: '10:30:05' },
        { speaker: 'customer', text: 'My dashboard has been throwing error 500 for the past two hours. I cannot access any of my reports.', timestamp: '10:30:18' },
        { speaker: 'agent', text: 'I apologize for the inconvenience. Let me check the system status. Have you tried clearing your browser cache?', timestamp: '10:30:35' },
        { speaker: 'customer', text: 'Yes, I tried that, and also tried different browsers. Same error everywhere.', timestamp: '10:30:50' },
        { speaker: 'agent', text: 'I see there may be a server-side issue affecting your account region. This needs to be escalated to our engineering team for immediate investigation.', timestamp: '10:31:20' },
        { speaker: 'customer', text: 'Please do. This is affecting my entire team.', timestamp: '10:31:35' },
      ],
      stepsAttempted: 'Browser cache clear, tested multiple browsers, checked system status - server-side issue identified',
      summary: 'Customer experiencing persistent Error 500 on dashboard. Basic troubleshooting attempted. Server-side issue identified requiring engineering escalation.',
      ticketCreated: false,
    },
    {
      id: 'call-003',
      caller: 'Emily Watson',
      callerPhone: '+1 (555) 345-6789',
      dateTime: '2026-02-26T11:05:00Z',
      duration: 195,
      category: 'account',
      status: 'resolved',
      severity: 'low',
      transcript: [
        { speaker: 'agent', text: 'Thank you for calling. How may I assist you?', timestamp: '11:05:03' },
        { speaker: 'customer', text: 'I need to update my billing address. We recently moved offices.', timestamp: '11:05:12' },
        { speaker: 'agent', text: 'I can help with that. Can you provide the new address?', timestamp: '11:05:20' },
        { speaker: 'customer', text: '1234 Innovation Drive, Suite 400, San Francisco, CA 94107.', timestamp: '11:05:35' },
        { speaker: 'agent', text: 'Your billing address has been updated successfully. The change will reflect on your next invoice.', timestamp: '11:05:55' },
      ],
      stepsAttempted: 'Verified account ownership, updated billing address in system',
      summary: 'Customer requested billing address update. Address updated successfully.',
      ticketCreated: false,
    },
    {
      id: 'call-004',
      caller: 'James Liu',
      callerPhone: '+1 (555) 567-8901',
      dateTime: '2026-02-26T12:20:00Z',
      duration: 612,
      category: 'product',
      status: 'escalated',
      severity: 'critical',
      transcript: [
        { speaker: 'agent', text: 'VoiceDesk support, how can I help?', timestamp: '12:20:03' },
        { speaker: 'customer', text: 'We are losing data. Our API integration is returning corrupted responses since this morning.', timestamp: '12:20:15' },
        { speaker: 'agent', text: 'This sounds urgent. Can you tell me which API endpoints are affected?', timestamp: '12:20:28' },
        { speaker: 'customer', text: 'The /v2/reports endpoint and /v2/analytics endpoint. We have 50,000 users depending on this data.', timestamp: '12:20:42' },
        { speaker: 'agent', text: 'I understand the severity. Let me check our API status and logs. This will need immediate attention from our platform team.', timestamp: '12:21:00' },
        { speaker: 'customer', text: 'We need this resolved within the hour. We are considering rolling back to v1 if this is not fixed.', timestamp: '12:21:18' },
        { speaker: 'agent', text: 'I am creating a P1 ticket right now and will have the on-call engineer contact you directly within 15 minutes.', timestamp: '12:21:35' },
      ],
      stepsAttempted: 'Identified affected endpoints, verified data corruption in API responses, checked system logs',
      summary: 'Critical API data corruption affecting /v2/reports and /v2/analytics endpoints. Customer has 50,000 affected users. Requires immediate P1 engineering escalation.',
      ticketCreated: true,
      ticketDetails: {
        ticket_subject: 'P1: API Data Corruption on /v2/reports and /v2/analytics',
        ticket_priority: 'urgent',
        ticket_category: 'product',
        ticket_description: 'Customer reporting corrupted API responses from /v2/reports and /v2/analytics endpoints since morning. 50,000 users affected.',
        customer_info: 'James Liu, Enterprise customer, +1 (555) 567-8901',
        steps_attempted: 'Identified affected endpoints, verified data corruption in API responses, checked system logs',
        recommended_actions: 'Immediate P1 engineering investigation, contact on-call engineer, prepare v1 rollback plan',
        status: 'created',
      },
    },
    {
      id: 'call-005',
      caller: 'Anna Kowalski',
      callerPhone: '+1 (555) 678-9012',
      dateTime: '2026-02-26T13:45:00Z',
      duration: 278,
      category: 'billing',
      status: 'resolved',
      severity: 'low',
      transcript: [
        { speaker: 'agent', text: 'Hello, thank you for calling VoiceDesk. How can I help you today?', timestamp: '13:45:04' },
        { speaker: 'customer', text: 'I would like to upgrade my plan from Starter to Professional.', timestamp: '13:45:15' },
        { speaker: 'agent', text: 'Great choice! The Professional plan includes advanced analytics and priority support. The upgrade will be prorated for the remaining billing cycle.', timestamp: '13:45:30' },
        { speaker: 'customer', text: 'That sounds good. Please go ahead with the upgrade.', timestamp: '13:45:42' },
        { speaker: 'agent', text: 'Your plan has been upgraded. You now have access to all Professional features. Is there anything else?', timestamp: '13:46:05' },
      ],
      stepsAttempted: 'Confirmed current plan, explained Professional plan features, processed upgrade with prorated billing',
      summary: 'Customer requested plan upgrade from Starter to Professional. Upgrade processed with prorated billing.',
      ticketCreated: false,
    },
    {
      id: 'call-006',
      caller: 'David Park',
      callerPhone: '+1 (555) 789-0123',
      dateTime: '2026-02-25T16:10:00Z',
      duration: 445,
      category: 'technical',
      status: 'resolved',
      severity: 'medium',
      transcript: [
        { speaker: 'agent', text: 'VoiceDesk support, what can I help you with?', timestamp: '16:10:02' },
        { speaker: 'customer', text: 'I am having trouble setting up SSO with our Okta instance.', timestamp: '16:10:14' },
        { speaker: 'agent', text: 'I can walk you through the SSO configuration. Do you have your Okta admin dashboard open?', timestamp: '16:10:26' },
        { speaker: 'customer', text: 'Yes, I have it ready.', timestamp: '16:10:32' },
        { speaker: 'agent', text: 'First, go to Applications and click Add Application. Search for VoiceDesk in the catalog. Then copy the Entity ID and SSO URL from our Settings page.', timestamp: '16:10:50' },
        { speaker: 'customer', text: 'Got it. SSO is working now. Thank you for the step-by-step help!', timestamp: '16:17:30' },
      ],
      stepsAttempted: 'Guided through Okta SSO setup, configured Entity ID and SSO URL, verified SSO login',
      summary: 'Customer needed help configuring SSO with Okta. Walked through complete setup process. SSO now functioning correctly.',
      ticketCreated: false,
    },
  ]
}

// ── Helpers ──
function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function formatDateTime(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return dateStr
  }
}

// ── Markdown renderer ──
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ── ErrorBoundary ──
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Status Badge ──
function StatusBadge({ status }: { status: string }) {
  if (status === 'resolved') {
    return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100"><FiCheckCircle className="mr-1 h-3 w-3" />Resolved</Badge>
  }
  if (status === 'escalated') {
    return <Badge className="bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100"><FiAlertTriangle className="mr-1 h-3 w-3" />Escalated</Badge>
  }
  return <Badge className="bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-100"><FiActivity className="mr-1 h-3 w-3" />In Progress</Badge>
}

// ── Priority Badge ──
function PriorityBadge({ priority }: { priority: string }) {
  const p = (priority ?? '').toLowerCase()
  if (p === 'urgent' || p === 'critical') return <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100">{priority}</Badge>
  if (p === 'high') return <Badge className="bg-orange-100 text-orange-700 border-orange-200 hover:bg-orange-100">{priority}</Badge>
  if (p === 'medium') return <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200 hover:bg-yellow-100">{priority}</Badge>
  return <Badge className="bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-100">{priority || 'low'}</Badge>
}

// ── Category Badge ──
function CategoryBadge({ category }: { category: string }) {
  const c = (category ?? '').toLowerCase()
  const colors: Record<string, string> = {
    billing: 'bg-violet-100 text-violet-700 border-violet-200',
    technical: 'bg-sky-100 text-sky-700 border-sky-200',
    account: 'bg-teal-100 text-teal-700 border-teal-200',
    product: 'bg-rose-100 text-rose-700 border-rose-200',
  }
  return <Badge className={cn(colors[c] || 'bg-slate-100 text-slate-600 border-slate-200', 'hover:opacity-90')}><FiTag className="mr-1 h-3 w-3" />{category || 'General'}</Badge>
}

// ── Voice Waveform ──
function VoiceWaveform({ active }: { active: boolean }) {
  return (
    <div className="flex items-center gap-1 h-10 justify-center">
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          className={cn(
            'w-1 rounded-full transition-all duration-150',
            active ? 'bg-emerald-500' : 'bg-muted-foreground/20'
          )}
          style={{
            height: active ? `${12 + Math.sin(i * 0.8) * 16 + 8}px` : '6px',
            animationName: active ? 'pulse' : 'none',
            animationDuration: `${0.6 + i * 0.1}s`,
            animationIterationCount: 'infinite',
            animationDirection: 'alternate',
          }}
        />
      ))}
    </div>
  )
}

// ── Metric Card ──
function MetricCard({ label, value, icon, trend, trendUp }: { label: string; value: string | number; icon: React.ReactNode; trend?: string; trendUp?: boolean }) {
  return (
    <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md">
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</span>
          <span className="text-muted-foreground/60">{icon}</span>
        </div>
        <div className="text-2xl font-semibold tracking-tight text-foreground">{value}</div>
        {trend && (
          <div className={cn('flex items-center gap-1 mt-1 text-xs font-medium', trendUp ? 'text-emerald-600' : 'text-red-500')}>
            {trendUp ? <FiArrowUp className="h-3 w-3" /> : <FiArrowDown className="h-3 w-3" />}
            {trend}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ── MAIN PAGE ──
export default function Page() {
  // Navigation
  const [activeSection, setActiveSection] = useState<'live' | 'history' | 'analytics' | 'kb'>('live')
  const [sampleData, setSampleData] = useState(false)

  // Call records
  const [callRecords, setCallRecords] = useState<CallRecord[]>([])
  const [selectedCall, setSelectedCall] = useState<CallRecord | null>(null)
  const [showCallDetail, setShowCallDetail] = useState(false)

  // Voice call state
  const [callStatus, setCallStatus] = useState<'idle' | 'connecting' | 'active' | 'ended'>('idle')
  const [callDuration, setCallDuration] = useState(0)
  const [liveTranscript, setLiveTranscript] = useState<TranscriptMessage[]>([])
  const [isMuted, setIsMuted] = useState(false)
  const isMutedRef = useRef(false)
  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const nextPlayTimeRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const sampleRateRef = useRef(24000)
  const transcriptEndRef = useRef<HTMLDivElement | null>(null)

  // Ticket creation
  const [creatingTicket, setCreatingTicket] = useState(false)
  const [ticketResult, setTicketResult] = useState<TicketDetails | null>(null)
  const [ticketError, setTicketError] = useState<string | null>(null)

  // Analytics chat
  const [analyticsChatMessages, setAnalyticsChatMessages] = useState<AnalyticsChatMessage[]>([])
  const [analyticsInput, setAnalyticsInput] = useState('')
  const [analyticsLoading, setAnalyticsLoading] = useState(false)

  // Call history filters
  const [searchFilter, setSearchFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // Agent activity
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Sample data toggle
  useEffect(() => {
    if (sampleData) {
      setCallRecords(generateDemoData())
    } else {
      setCallRecords([])
    }
  }, [sampleData])

  // Scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [liveTranscript])

  // ── Voice Agent Functions ──
  const startVoiceCall = useCallback(async () => {
    try {
      setCallStatus('connecting')
      setLiveTranscript([])
      setCallDuration(0)
      nextPlayTimeRef.current = 0

      // 1. Start session
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: VOICE_AGENT_ID }),
      })
      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate ?? 24000
      sampleRateRef.current = sampleRate

      if (!wsUrl) {
        setCallStatus('idle')
        return
      }

      // 2. Set up audio context
      const audioContext = new AudioContext({ sampleRate })
      audioContextRef.current = audioContext

      // 3. Get mic stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: { ideal: sampleRate }, channelCount: 1, echoCancellation: true, noiseSuppression: true } })
      streamRef.current = stream

      // 4. Connect WebSocket
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setCallStatus('active')
        // Start duration timer
        const startTime = Date.now()
        timerRef.current = setInterval(() => {
          setCallDuration(Math.floor((Date.now() - startTime) / 1000))
        }, 1000)

        // 5. Set up audio processing
        const source = audioContext.createMediaStreamSource(stream)
        const processor = audioContext.createScriptProcessor(4096, 1, 1)
        processorRef.current = processor

        // Connect through silent gain node to avoid echo
        const silentGain = audioContext.createGain()
        silentGain.gain.value = 0
        silentGain.connect(audioContext.destination)
        source.connect(processor)
        processor.connect(silentGain)

        processor.onaudioprocess = (e) => {
          if (isMutedRef.current) return
          if (ws.readyState !== WebSocket.OPEN) return

          const inputData = e.inputBuffer.getChannelData(0)
          const pcm16 = new Int16Array(inputData.length)
          for (let i = 0; i < inputData.length; i++) {
            const s = Math.max(-1, Math.min(1, inputData[i]))
            pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
          }

          const uint8 = new Uint8Array(pcm16.buffer)
          let binary = ''
          for (let i = 0; i < uint8.length; i++) {
            binary += String.fromCharCode(uint8[i])
          }
          const base64 = btoa(binary)

          ws.send(JSON.stringify({
            type: 'audio',
            audio: base64,
            sampleRate: sampleRate,
          }))
        }
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          if (msg.type === 'audio' && msg.audio) {
            // Decode and play audio
            const binaryStr = atob(msg.audio)
            const bytes = new Uint8Array(binaryStr.length)
            for (let i = 0; i < binaryStr.length; i++) {
              bytes[i] = binaryStr.charCodeAt(i)
            }
            const pcm16 = new Int16Array(bytes.buffer)
            const float32 = new Float32Array(pcm16.length)
            for (let i = 0; i < pcm16.length; i++) {
              float32[i] = pcm16[i] / 32768
            }

            if (audioContextRef.current) {
              const ac = audioContextRef.current
              const audioBuffer = ac.createBuffer(1, float32.length, sampleRateRef.current)
              audioBuffer.getChannelData(0).set(float32)

              const sourceNode = ac.createBufferSource()
              sourceNode.buffer = audioBuffer
              sourceNode.connect(ac.destination)

              const now = ac.currentTime
              const startTime = Math.max(now, nextPlayTimeRef.current)
              sourceNode.start(startTime)
              nextPlayTimeRef.current = startTime + audioBuffer.duration
            }
          }

          if (msg.type === 'transcript') {
            const speaker = msg.role === 'user' ? 'customer' : 'agent'
            const now = new Date()
            const ts = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`
            setLiveTranscript(prev => {
              // Update last message if same speaker (partial transcript)
              if (prev.length > 0 && prev[prev.length - 1].speaker === speaker && msg.partial) {
                const updated = [...prev]
                updated[updated.length - 1] = { speaker, text: msg.text || msg.content || '', timestamp: ts }
                return updated
              }
              return [...prev, { speaker, text: msg.text || msg.content || '', timestamp: ts }]
            })
          }

          if (msg.type === 'thinking') {
            // Agent is thinking - can show indicator
          }

          if (msg.type === 'error') {
            console.error('Voice agent error:', msg)
          }
        } catch {
          // Non-JSON message, ignore
        }
      }

      ws.onclose = () => {
        endVoiceCall()
      }

      ws.onerror = () => {
        setCallStatus('idle')
      }
    } catch (err) {
      console.error('Failed to start voice call:', err)
      setCallStatus('idle')
    }
  }, [])

  const endVoiceCall = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    nextPlayTimeRef.current = 0

    setCallStatus('ended')

    // Save call to records if there is transcript
    setLiveTranscript(prev => {
      if (prev.length > 0) {
        const newCall: CallRecord = {
          id: `call-live-${Date.now()}`,
          caller: 'Live Caller',
          callerPhone: 'Voice Call',
          dateTime: new Date().toISOString(),
          duration: callDuration,
          category: 'general',
          status: 'in-progress',
          severity: 'medium',
          transcript: prev,
          stepsAttempted: 'Voice call with AI triage agent',
          summary: prev.map(m => `${m.speaker}: ${m.text}`).join(' | ').slice(0, 200),
          ticketCreated: false,
        }
        setCallRecords(records => [newCall, ...records])
      }
      return prev
    })
  }, [callDuration])

  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      isMutedRef.current = !prev
      return !prev
    })
  }, [])

  // ── Ticket Creation ──
  const handleCreateTicket = useCallback(async (call: CallRecord) => {
    setCreatingTicket(true)
    setTicketResult(null)
    setTicketError(null)
    setActiveAgentId(TICKET_AGENT_ID)

    const transcriptText = call.transcript.map(m => `${m.speaker === 'customer' ? 'Customer' : 'Agent'}: ${m.text}`).join('\n')
    const message = `Create a support ticket from this call:\n\nCaller: ${call.caller}\nPhone: ${call.callerPhone}\nCategory: ${call.category}\nSeverity: ${call.severity}\nSummary: ${call.summary}\nSteps Attempted: ${call.stepsAttempted}\n\nTranscript:\n${transcriptText}`

    try {
      const result = await callAIAgent(message, TICKET_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result ?? {}
        const ticket: TicketDetails = {
          ticket_subject: data?.ticket_subject ?? 'Support Ticket',
          ticket_priority: data?.ticket_priority ?? call.severity,
          ticket_category: data?.ticket_category ?? call.category,
          ticket_description: data?.ticket_description ?? call.summary,
          customer_info: data?.customer_info ?? `${call.caller} ${call.callerPhone}`,
          steps_attempted: data?.steps_attempted ?? call.stepsAttempted,
          recommended_actions: data?.recommended_actions ?? 'Review and follow up',
          status: data?.status ?? 'created',
        }
        setTicketResult(ticket)
        // Update call record
        setCallRecords(prev => prev.map(c =>
          c.id === call.id ? { ...c, ticketCreated: true, ticketDetails: ticket } : c
        ))
        if (selectedCall?.id === call.id) {
          setSelectedCall(prev => prev ? { ...prev, ticketCreated: true, ticketDetails: ticket } : prev)
        }
      } else {
        setTicketError(result?.error ?? 'Failed to create ticket')
      }
    } catch {
      setTicketError('An unexpected error occurred')
    }
    setCreatingTicket(false)
    setActiveAgentId(null)
  }, [selectedCall])

  // ── Analytics Agent ──
  const handleAnalyticsQuery = useCallback(async (query: string) => {
    if (!query.trim()) return
    setAnalyticsLoading(true)
    setActiveAgentId(ANALYTICS_AGENT_ID)
    setAnalyticsChatMessages(prev => [...prev, { role: 'user', content: query }])
    setAnalyticsInput('')

    try {
      const result = await callAIAgent(query, ANALYTICS_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result ?? {}
        const answer = data?.answer ?? data?.text ?? result?.response?.message ?? 'No response received.'
        setAnalyticsChatMessages(prev => [...prev, {
          role: 'agent',
          content: answer,
          data: {
            answer: data?.answer ?? '',
            key_metrics: data?.key_metrics ?? '',
            trends: data?.trends ?? '',
            recommendations: data?.recommendations ?? '',
            data_period: data?.data_period ?? '',
          },
        }])
      } else {
        setAnalyticsChatMessages(prev => [...prev, {
          role: 'agent',
          content: `Error: ${result?.error ?? 'Failed to get analytics'}`,
        }])
      }
    } catch {
      setAnalyticsChatMessages(prev => [...prev, {
        role: 'agent',
        content: 'An unexpected error occurred.',
      }])
    }
    setAnalyticsLoading(false)
    setActiveAgentId(null)
  }, [])

  // ── Filtered Calls ──
  const filteredCalls = callRecords.filter(call => {
    if (statusFilter !== 'all' && call.status !== statusFilter) return false
    if (categoryFilter !== 'all' && call.category !== categoryFilter) return false
    if (searchFilter && !call.caller.toLowerCase().includes(searchFilter.toLowerCase()) && !call.summary.toLowerCase().includes(searchFilter.toLowerCase())) return false
    return true
  })

  // ── Computed Metrics ──
  const resolvedCount = callRecords.filter(c => c.status === 'resolved').length
  const escalatedCount = callRecords.filter(c => c.status === 'escalated').length
  const avgDuration = callRecords.length > 0 ? Math.round(callRecords.reduce((acc, c) => acc + c.duration, 0) / callRecords.length) : 0
  const resolutionRate = callRecords.length > 0 ? Math.round((resolvedCount / callRecords.length) * 100) : 0

  // ── Navigation Items ──
  const navItems = [
    { key: 'live' as const, label: 'Live Calls', icon: <FiPhone className="h-4 w-4" /> },
    { key: 'history' as const, label: 'Call History', icon: <FiClock className="h-4 w-4" /> },
    { key: 'analytics' as const, label: 'Analytics', icon: <FiBarChart2 className="h-4 w-4" /> },
    { key: 'kb' as const, label: 'Knowledge Base', icon: <FiDatabase className="h-4 w-4" /> },
  ]

  // ── KB Section ──
  function KBSection({ ragId, title, description }: { ragId: string; title: string; description: string }) {
    const kb = useRAGKnowledgeBase()
    const [uploadFile, setUploadFile] = useState<File | null>(null)
    const [uploadStatus, setUploadStatus] = useState<string | null>(null)
    const [crawlUrl, setCrawlUrl] = useState('')
    const [crawlStatus, setCrawlStatus] = useState<string | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
      kb.fetchDocuments(ragId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ragId])

    const handleUpload = async () => {
      if (!uploadFile) return
      setUploadStatus('Uploading...')
      const result = await kb.uploadDocument(ragId, uploadFile)
      if (result.success) {
        setUploadStatus('Document uploaded and training started.')
        setUploadFile(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
      } else {
        setUploadStatus(`Error: ${result?.error ?? 'Upload failed'}`)
      }
    }

    const handleDelete = async (fileName: string) => {
      await kb.removeDocuments(ragId, [fileName])
    }

    const handleCrawl = async () => {
      if (!crawlUrl.trim()) return
      setCrawlStatus('Crawling...')
      const result = await kb.crawlSite(ragId, crawlUrl)
      if (result.success) {
        setCrawlStatus('Website crawled successfully.')
        setCrawlUrl('')
        await kb.fetchDocuments(ragId)
      } else {
        setCrawlStatus(`Error: ${result?.error ?? 'Crawl failed'}`)
      }
    }

    const docs = Array.isArray(kb.documents) ? kb.documents : []

    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-foreground">{title}</h3>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>

        {/* Upload */}
        <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2"><FiUpload className="h-4 w-4" />Upload Document</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) setUploadFile(f)
                }}
                className="flex-1"
              />
              <Button onClick={handleUpload} disabled={!uploadFile || kb.loading} size="sm">
                {kb.loading ? <FiLoader className="h-4 w-4 animate-spin" /> : <FiUpload className="h-4 w-4" />}
              </Button>
            </div>
            {uploadStatus && <p className="text-xs text-muted-foreground">{uploadStatus}</p>}
          </CardContent>
        </Card>

        {/* Crawl */}
        <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2"><FiGlobe className="h-4 w-4" />Crawl Website</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="https://example.com/docs"
                value={crawlUrl}
                onChange={(e) => setCrawlUrl(e.target.value)}
                className="flex-1"
              />
              <Button onClick={handleCrawl} disabled={!crawlUrl.trim() || kb.loading} size="sm">
                {kb.loading ? <FiLoader className="h-4 w-4 animate-spin" /> : <FiLink className="h-4 w-4" />}
              </Button>
            </div>
            {crawlStatus && <p className="text-xs text-muted-foreground">{crawlStatus}</p>}
          </CardContent>
        </Card>

        {/* Documents */}
        <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2"><FiFile className="h-4 w-4" />Documents ({docs.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {kb.loading && docs.length === 0 ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : docs.length === 0 ? (
              <div className="text-center py-6">
                <FiDatabase className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground">No documents uploaded yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {docs.map((doc, i) => (
                  <div key={doc?.id ?? i} className="flex items-center justify-between p-2 rounded-lg bg-muted/40 hover:bg-muted/60 transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      <FiFile className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <span className="text-sm truncate">{doc?.fileName ?? 'Unknown'}</span>
                      {doc?.status && <Badge variant="outline" className="text-xs">{doc.status}</Badge>}
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(doc?.fileName ?? '')} disabled={kb.loading}>
                      <FiTrash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            {kb.error && <p className="text-xs text-destructive mt-2">{kb.error}</p>}
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100/80 to-blue-50/50 text-foreground">
        <div className="flex h-screen overflow-hidden">
          {/* ── Sidebar ── */}
          <aside className="w-64 flex-shrink-0 bg-white/70 backdrop-blur-lg border-r border-border/60 flex flex-col">
            {/* Logo */}
            <div className="p-5 border-b border-border/40">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center">
                  <FiHeadphones className="h-5 w-5 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold tracking-tight text-foreground" style={{ letterSpacing: '-0.01em' }}>VoiceDesk</h1>
                  <p className="text-[10px] text-muted-foreground font-medium tracking-wider uppercase">AI Voice Support</p>
                </div>
              </div>
              {callStatus === 'active' && (
                <div className="mt-3 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-medium text-emerald-700">Call Active</span>
                </div>
              )}
            </div>

            {/* Navigation */}
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map(item => (
                <button
                  key={item.key}
                  onClick={() => setActiveSection(item.key)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                    activeSection === item.key
                      ? 'bg-primary text-primary-foreground shadow-md'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                  )}
                >
                  {item.icon}
                  {item.label}
                  {item.key === 'live' && callStatus === 'active' && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </button>
              ))}
            </nav>

            {/* Sample Data + Agent Info */}
            <div className="p-3 border-t border-border/40 space-y-3">
              <div className="flex items-center justify-between px-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-medium">Sample Data</Label>
                <Switch id="sample-toggle" checked={sampleData} onCheckedChange={setSampleData} />
              </div>

              <div className="p-3 rounded-xl bg-muted/40 space-y-2">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Agents</p>
                {[
                  { name: 'Voice Triage', id: VOICE_AGENT_ID, type: 'Voice' },
                  { name: 'Ticket Creator', id: TICKET_AGENT_ID, type: 'JSON' },
                  { name: 'Call Analytics', id: ANALYTICS_AGENT_ID, type: 'JSON' },
                ].map(agent => (
                  <div key={agent.id} className="flex items-center gap-2">
                    <span className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', activeAgentId === agent.id ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30')} />
                    <span className="text-[11px] text-muted-foreground truncate">{agent.name}</span>
                    <Badge variant="outline" className="ml-auto text-[9px] px-1 py-0">{agent.type}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* ── Main Content ── */}
          <main className="flex-1 overflow-y-auto">
            {/* Header */}
            <header className="sticky top-0 z-10 bg-white/60 backdrop-blur-xl border-b border-border/40 px-6 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold tracking-tight" style={{ letterSpacing: '-0.01em' }}>
                  {activeSection === 'live' && 'Live Calls'}
                  {activeSection === 'history' && 'Call History'}
                  {activeSection === 'analytics' && 'Analytics Dashboard'}
                  {activeSection === 'kb' && 'Knowledge Base'}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {activeSection === 'live' && 'Monitor and manage active voice support calls'}
                  {activeSection === 'history' && 'Browse and search all historical calls'}
                  {activeSection === 'analytics' && 'Query call data and manage analytics knowledge base'}
                  {activeSection === 'kb' && 'Manage support knowledge base documents'}
                </p>
              </div>
              {activeAgentId && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200">
                  <FiLoader className="h-3 w-3 text-blue-600 animate-spin" />
                  <span className="text-xs font-medium text-blue-700">Agent Processing</span>
                </div>
              )}
            </header>

            <div className="p-6">
              {/* ═══ LIVE CALLS ═══ */}
              {activeSection === 'live' && (
                <div className="space-y-6">
                  {/* Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <MetricCard label="Active Calls" value={callStatus === 'active' ? 1 : 0} icon={<FiPhone className="h-5 w-5" />} />
                    <MetricCard label="Resolved Today" value={resolvedCount} icon={<FiCheckCircle className="h-5 w-5" />} trend="+12% vs yesterday" trendUp />
                    <MetricCard label="Escalated" value={escalatedCount} icon={<FiAlertTriangle className="h-5 w-5" />} trend="-5% vs yesterday" trendUp />
                    <MetricCard label="Avg Duration" value={formatDuration(avgDuration)} icon={<FiClock className="h-5 w-5" />} />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Active Call Panel */}
                    <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                          <FiPhone className="h-4 w-4" />Active Call
                          {callStatus === 'active' && <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />}
                        </CardTitle>
                        <CardDescription className="text-xs">Voice Triage & Resolution Agent</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {callStatus === 'idle' && (
                          <div className="text-center py-8 space-y-4">
                            <div className="h-16 w-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto">
                              <FiPhone className="h-7 w-7 text-muted-foreground/50" />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-foreground">No active call</p>
                              <p className="text-xs text-muted-foreground mt-1">Start a new call to begin voice triage</p>
                            </div>
                            <Button onClick={startVoiceCall} className="gap-2">
                              <FiPhone className="h-4 w-4" />Start Call
                            </Button>
                          </div>
                        )}

                        {callStatus === 'connecting' && (
                          <div className="text-center py-8 space-y-4">
                            <div className="h-16 w-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto border-2 border-blue-200">
                              <FiLoader className="h-7 w-7 text-blue-500 animate-spin" />
                            </div>
                            <p className="text-sm font-medium text-foreground">Connecting...</p>
                            <p className="text-xs text-muted-foreground">Setting up voice session</p>
                          </div>
                        )}

                        {(callStatus === 'active' || callStatus === 'ended') && (
                          <>
                            {/* Call info bar */}
                            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/30">
                              <div className="flex items-center gap-3">
                                <div className={cn('h-3 w-3 rounded-full', callStatus === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30')} />
                                <span className="text-sm font-medium">{callStatus === 'active' ? 'Call Active' : 'Call Ended'}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <FiClock className="h-3.5 w-3.5 text-muted-foreground" />
                                <span className="text-sm font-mono text-muted-foreground">{formatDuration(callDuration)}</span>
                              </div>
                            </div>

                            {/* Waveform */}
                            <VoiceWaveform active={callStatus === 'active' && !isMuted} />

                            {/* Controls */}
                            {callStatus === 'active' && (
                              <div className="flex items-center justify-center gap-3">
                                <Button variant={isMuted ? 'destructive' : 'outline'} size="sm" onClick={toggleMute} className="gap-2">
                                  {isMuted ? <FiMicOff className="h-4 w-4" /> : <FiMic className="h-4 w-4" />}
                                  {isMuted ? 'Unmute' : 'Mute'}
                                </Button>
                                <Button variant="destructive" size="sm" onClick={endVoiceCall} className="gap-2">
                                  <FiPhoneOff className="h-4 w-4" />End Call
                                </Button>
                              </div>
                            )}

                            {callStatus === 'ended' && (
                              <div className="flex items-center justify-center gap-3">
                                <Button onClick={() => { setCallStatus('idle'); setLiveTranscript([]); setCallDuration(0) }} variant="outline" size="sm" className="gap-2">
                                  <FiRefreshCw className="h-4 w-4" />New Call
                                </Button>
                              </div>
                            )}

                            {/* Live Transcript */}
                            <div>
                              <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Live Transcript</p>
                              <ScrollArea className="h-48 rounded-lg border border-border/40 p-3">
                                {liveTranscript.length === 0 ? (
                                  <p className="text-xs text-muted-foreground text-center py-4">{callStatus === 'active' ? 'Listening for speech...' : 'No transcript recorded'}</p>
                                ) : (
                                  <div className="space-y-2">
                                    {liveTranscript.map((msg, i) => (
                                      <div key={i} className={cn('flex', msg.speaker === 'customer' ? 'justify-start' : 'justify-end')}>
                                        <div className={cn('max-w-[80%] rounded-xl px-3 py-2', msg.speaker === 'customer' ? 'bg-blue-50 text-blue-900' : 'bg-muted text-foreground')}>
                                          <p className="text-xs font-medium mb-0.5">{msg.speaker === 'customer' ? 'Customer' : 'Agent'}</p>
                                          <p className="text-sm">{msg.text}</p>
                                          <p className="text-[10px] text-muted-foreground mt-1">{msg.timestamp}</p>
                                        </div>
                                      </div>
                                    ))}
                                    <div ref={transcriptEndRef} />
                                  </div>
                                )}
                              </ScrollArea>
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>

                    {/* Recent Calls */}
                    <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                          <FiClock className="h-4 w-4" />Recent Calls
                        </CardTitle>
                        <CardDescription className="text-xs">Latest call activity</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <ScrollArea className="h-[420px]">
                          {callRecords.length === 0 ? (
                            <div className="text-center py-10">
                              <FiPhone className="h-8 w-8 mx-auto text-muted-foreground/30 mb-3" />
                              <p className="text-sm text-muted-foreground">No calls recorded yet</p>
                              <p className="text-xs text-muted-foreground mt-1">Toggle Sample Data to see demo calls</p>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {callRecords.slice(0, 10).map(call => (
                                <button
                                  key={call.id}
                                  onClick={() => { setSelectedCall(call); setShowCallDetail(true); setTicketResult(null); setTicketError(null) }}
                                  className="w-full text-left p-3 rounded-xl hover:bg-muted/50 transition-all duration-200 border border-transparent hover:border-border/40 group"
                                >
                                  <div className="flex items-center justify-between mb-1.5">
                                    <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">{call.caller}</span>
                                    <StatusBadge status={call.status} />
                                  </div>
                                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                    <span>{formatDateTime(call.dateTime)}</span>
                                    <span>{formatDuration(call.duration)}</span>
                                    <CategoryBadge category={call.category} />
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-1.5 line-clamp-1">{call.summary}</p>
                                </button>
                              ))}
                            </div>
                          )}
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {/* ═══ CALL HISTORY ═══ */}
              {activeSection === 'history' && (
                <div className="space-y-4">
                  {/* Filters */}
                  <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md">
                    <CardContent className="p-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="relative flex-1 min-w-[200px]">
                          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Search by caller name or summary..."
                            value={searchFilter}
                            onChange={(e) => setSearchFilter(e.target.value)}
                            className="pl-9"
                          />
                        </div>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                          <SelectTrigger className="w-[150px]">
                            <SelectValue placeholder="Status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="resolved">Resolved</SelectItem>
                            <SelectItem value="escalated">Escalated</SelectItem>
                            <SelectItem value="in-progress">In Progress</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                          <SelectTrigger className="w-[150px]">
                            <SelectValue placeholder="Category" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Categories</SelectItem>
                            <SelectItem value="billing">Billing</SelectItem>
                            <SelectItem value="technical">Technical</SelectItem>
                            <SelectItem value="account">Account</SelectItem>
                            <SelectItem value="product">Product</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Table */}
                  <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md">
                    <CardContent className="p-0">
                      {filteredCalls.length === 0 ? (
                        <div className="text-center py-16">
                          <FiSearch className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                          <p className="text-sm font-medium text-foreground">No calls found</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {callRecords.length === 0 ? 'Toggle Sample Data to see demo calls' : 'Try adjusting your filters'}
                          </p>
                        </div>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow className="hover:bg-transparent">
                              <TableHead className="font-medium">Caller</TableHead>
                              <TableHead className="font-medium">Date / Time</TableHead>
                              <TableHead className="font-medium">Duration</TableHead>
                              <TableHead className="font-medium">Category</TableHead>
                              <TableHead className="font-medium">Severity</TableHead>
                              <TableHead className="font-medium">Status</TableHead>
                              <TableHead className="font-medium text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredCalls.map(call => (
                              <TableRow key={call.id} className="cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => { setSelectedCall(call); setShowCallDetail(true); setTicketResult(null); setTicketError(null) }}>
                                <TableCell>
                                  <div>
                                    <p className="text-sm font-medium">{call.caller}</p>
                                    <p className="text-xs text-muted-foreground">{call.callerPhone}</p>
                                  </div>
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground">{formatDateTime(call.dateTime)}</TableCell>
                                <TableCell className="text-sm text-muted-foreground">{formatDuration(call.duration)}</TableCell>
                                <TableCell><CategoryBadge category={call.category} /></TableCell>
                                <TableCell><PriorityBadge priority={call.severity} /></TableCell>
                                <TableCell><StatusBadge status={call.status} /></TableCell>
                                <TableCell className="text-right">
                                  <Button variant="ghost" size="sm"><FiChevronRight className="h-4 w-4" /></Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* ═══ ANALYTICS ═══ */}
              {activeSection === 'analytics' && (
                <div className="space-y-6">
                  {/* Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <MetricCard label="Total Calls" value={callRecords.length} icon={<FiPhone className="h-5 w-5" />} />
                    <MetricCard label="Resolution Rate" value={`${resolutionRate}%`} icon={<FiCheckCircle className="h-5 w-5" />} trend="+3% this week" trendUp />
                    <MetricCard label="Avg Handle Time" value={formatDuration(avgDuration)} icon={<FiClock className="h-5 w-5" />} trend="-8% improvement" trendUp />
                    <MetricCard label="Top Issue" value={callRecords.length > 0 ? (() => { const cats: Record<string, number> = {}; callRecords.forEach(c => { cats[c.category] = (cats[c.category] || 0) + 1 }); const sorted = Object.entries(cats).sort(([, a], [, b]) => b - a); return sorted[0]?.[0] ?? 'N/A' })() : 'N/A'} icon={<FiTag className="h-5 w-5" />} />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Analytics Chat */}
                    <Card className="bg-white/75 backdrop-blur-lg border border-white/18 shadow-md flex flex-col">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                          <FiMessageSquare className="h-4 w-4" />Call Analytics Agent
                        </CardTitle>
                        <CardDescription className="text-xs">Ask questions about call data, trends, and performance</CardDescription>
                      </CardHeader>
                      <CardContent className="flex-1 flex flex-col">
                        <ScrollArea className="flex-1 h-[350px] mb-4 rounded-lg border border-border/40 p-3">
                          {analyticsChatMessages.length === 0 ? (
                            <div className="text-center py-8">
                              <FiBarChart2 className="h-8 w-8 mx-auto text-muted-foreground/30 mb-3" />
                              <p className="text-sm text-muted-foreground">Ask the analytics agent about your call data</p>
                              <div className="flex flex-wrap gap-2 justify-center mt-4">
                                {['Top issues this week', 'Resolution trend', 'Escalation rate', 'Common complaints'].map(chip => (
                                  <button
                                    key={chip}
                                    onClick={() => handleAnalyticsQuery(chip)}
                                    className="px-3 py-1.5 rounded-full border border-border/60 text-xs text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
                                  >
                                    {chip}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              {analyticsChatMessages.map((msg, i) => (
                                <div key={i} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                                  <div className={cn('max-w-[90%] rounded-xl px-4 py-3', msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted/60')}>
                                    {msg.role === 'user' ? (
                                      <p className="text-sm">{msg.content}</p>
                                    ) : (
                                      <div className="space-y-3">
                                        {msg.data?.answer && (
                                          <div>{renderMarkdown(msg.data.answer)}</div>
                                        )}
                                        {!msg.data?.answer && msg.content && (
                                          <div>{renderMarkdown(msg.content)}</div>
                                        )}
                                        {msg.data?.key_metrics && (
                                          <div className="p-2.5 rounded-lg bg-white/50 border border-border/30">
                                            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Key Metrics</p>
                                            {renderMarkdown(msg.data.key_metrics)}
                                          </div>
                                        )}
                                        {msg.data?.trends && (
                                          <div className="p-2.5 rounded-lg bg-white/50 border border-border/30">
                                            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Trends</p>
                                            {renderMarkdown(msg.data.trends)}
                                          </div>
                                        )}
                                        {msg.data?.recommendations && (
                                          <div className="p-2.5 rounded-lg bg-white/50 border border-border/30">
                                            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Recommendations</p>
                                            {renderMarkdown(msg.data.recommendations)}
                                          </div>
                                        )}
                                        {msg.data?.data_period && (
                                          <p className="text-[10px] text-muted-foreground">Period: {msg.data.data_period}</p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                              {analyticsLoading && (
                                <div className="flex justify-start">
                                  <div className="bg-muted/60 rounded-xl px-4 py-3 space-y-2">
                                    <Skeleton className="h-4 w-48" />
                                    <Skeleton className="h-4 w-32" />
                                    <Skeleton className="h-4 w-40" />
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </ScrollArea>

                        <div className="flex gap-2">
                          <Input
                            placeholder="Ask about call data, trends..."
                            value={analyticsInput}
                            onChange={(e) => setAnalyticsInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAnalyticsQuery(analyticsInput) } }}
                            disabled={analyticsLoading}
                          />
                          <Button onClick={() => handleAnalyticsQuery(analyticsInput)} disabled={analyticsLoading || !analyticsInput.trim()} size="sm">
                            {analyticsLoading ? <FiLoader className="h-4 w-4 animate-spin" /> : <FiSend className="h-4 w-4" />}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Call History KB */}
                    <KBSection ragId={RAG_ID_CALL_HISTORY} title="Call History Knowledge Base" description="Upload call transcripts and ticket data for analytics" />
                  </div>
                </div>
              )}

              {/* ═══ KNOWLEDGE BASE ═══ */}
              {activeSection === 'kb' && (
                <KBSection ragId={RAG_ID_SUPPORT} title="Support Knowledge Base" description="FAQ docs, product manuals, and company policies for customer support triage" />
              )}
            </div>
          </main>
        </div>

        {/* ═══ CALL DETAIL DIALOG ═══ */}
        <Dialog open={showCallDetail} onOpenChange={setShowCallDetail}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white/95 backdrop-blur-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <span>Call Detail</span>
                {selectedCall && <StatusBadge status={selectedCall.status} />}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {selectedCall ? `${selectedCall.caller} - ${formatDateTime(selectedCall.dateTime)} - ${formatDuration(selectedCall.duration)}` : ''}
              </DialogDescription>
            </DialogHeader>

            {selectedCall && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
                {/* Transcript */}
                <div>
                  <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <FiMessageSquare className="h-4 w-4" />Transcript
                  </h4>
                  <ScrollArea className="h-[400px] rounded-lg border border-border/40 p-3">
                    <div className="space-y-2">
                      {Array.isArray(selectedCall.transcript) && selectedCall.transcript.map((msg, i) => (
                        <div key={i} className={cn('flex', msg.speaker === 'customer' ? 'justify-start' : 'justify-end')}>
                          <div className={cn('max-w-[85%] rounded-xl px-3 py-2', msg.speaker === 'customer' ? 'bg-blue-50 text-blue-900' : 'bg-muted text-foreground')}>
                            <p className="text-[10px] font-semibold mb-0.5 uppercase tracking-wider">{msg.speaker === 'customer' ? 'Customer' : 'Agent'}</p>
                            <p className="text-sm leading-relaxed">{msg.text}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">{msg.timestamp}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>

                {/* Metadata + Actions */}
                <div className="space-y-4">
                  {/* Resolution banner */}
                  <div className={cn('p-4 rounded-xl border', selectedCall.status === 'resolved' ? 'bg-emerald-50 border-emerald-200' : selectedCall.status === 'escalated' ? 'bg-amber-50 border-amber-200' : 'bg-blue-50 border-blue-200')}>
                    <div className="flex items-center gap-2 mb-1">
                      {selectedCall.status === 'resolved' ? <FiCheckCircle className="h-5 w-5 text-emerald-600" /> : selectedCall.status === 'escalated' ? <FiAlertTriangle className="h-5 w-5 text-amber-600" /> : <FiActivity className="h-5 w-5 text-blue-600" />}
                      <span className="font-semibold text-sm">{selectedCall.status === 'resolved' ? 'Issue Resolved' : selectedCall.status === 'escalated' ? 'Needs Escalation' : 'In Progress'}</span>
                    </div>
                    <p className="text-xs text-muted-foreground ml-7">{selectedCall.summary}</p>
                  </div>

                  {/* Metadata */}
                  <Card className="bg-white/60 border border-border/40">
                    <CardContent className="p-4 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Category</p>
                          <CategoryBadge category={selectedCall.category} />
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Severity</p>
                          <PriorityBadge priority={selectedCall.severity} />
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Caller</p>
                          <p className="text-sm mt-0.5">{selectedCall.caller}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Phone</p>
                          <p className="text-sm mt-0.5">{selectedCall.callerPhone}</p>
                        </div>
                      </div>
                      <Separator />
                      <div>
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Steps Attempted</p>
                        <p className="text-sm text-muted-foreground">{selectedCall.stepsAttempted}</p>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Ticket Actions */}
                  {selectedCall.status === 'escalated' && !selectedCall.ticketCreated && (
                    <Card className="bg-white/60 border border-amber-200">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-foreground">Create Support Ticket</p>
                            <p className="text-xs text-muted-foreground mt-0.5">Generate a HubSpot ticket from this call</p>
                          </div>
                          <Button onClick={() => handleCreateTicket(selectedCall)} disabled={creatingTicket} size="sm" className="gap-2">
                            {creatingTicket ? <FiLoader className="h-4 w-4 animate-spin" /> : <FiAlertTriangle className="h-4 w-4" />}
                            {creatingTicket ? 'Creating...' : 'Create Ticket'}
                          </Button>
                        </div>
                        {ticketError && <p className="text-xs text-destructive mt-2">{ticketError}</p>}
                      </CardContent>
                    </Card>
                  )}

                  {/* Ticket Result */}
                  {(ticketResult || selectedCall.ticketDetails) && (
                    <Card className="bg-emerald-50/50 border border-emerald-200">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2 text-emerald-700">
                          <FiCheckCircle className="h-4 w-4" />Ticket Created
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {(() => {
                          const ticket = ticketResult || selectedCall.ticketDetails
                          if (!ticket) return null
                          return (
                            <>
                              <div>
                                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Subject</p>
                                <p className="text-sm font-medium">{ticket.ticket_subject}</p>
                              </div>
                              <div className="flex gap-2">
                                <div>
                                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Priority</p>
                                  <PriorityBadge priority={ticket.ticket_priority} />
                                </div>
                                <div>
                                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Category</p>
                                  <CategoryBadge category={ticket.ticket_category} />
                                </div>
                                <div>
                                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Status</p>
                                  <Badge variant="outline" className="text-xs">{ticket.status}</Badge>
                                </div>
                              </div>
                              <div>
                                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Description</p>
                                <p className="text-xs text-muted-foreground">{ticket.ticket_description}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Customer Info</p>
                                <p className="text-xs text-muted-foreground">{ticket.customer_info}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Steps Attempted</p>
                                <p className="text-xs text-muted-foreground">{ticket.steps_attempted}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Recommended Actions</p>
                                <p className="text-xs text-muted-foreground">{ticket.recommended_actions}</p>
                              </div>
                            </>
                          )
                        })()}
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  )
}
