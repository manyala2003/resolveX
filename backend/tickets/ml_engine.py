"""
ML engine for ResolveX:
- AI ticket categorization with confidence scores
- Incident detection and automatic ticket grouping
- Predictive analytics
"""
import re
from datetime import timedelta
from django.utils import timezone
from collections import defaultdict


# ── Keyword weights for categorization ───────────────────────────────────────
CATEGORY_KEYWORDS = {
    'hardware': {
        'keywords': ['laptop', 'computer', 'pc', 'monitor', 'screen', 'keyboard', 'mouse',
                     'hardware', 'device', 'printer hardware', 'ram', 'disk', 'hard drive',
                     'battery', 'charger', 'power supply', 'usb', 'port', 'cable', 'heat',
                     'fan', 'noise', 'physical', 'broken', 'damaged', 'not turning on'],
        'weight': 1.0
    },
    'software': {
        'keywords': ['software', 'application', 'app', 'program', 'install', 'uninstall',
                     'update', 'upgrade', 'crash', 'error', 'bug', 'freeze', 'slow',
                     'not responding', 'windows', 'microsoft', 'office', 'excel', 'word',
                     'powerpoint', 'teams', 'zoom', 'license', 'activation', 'driver',
                     'virus', 'antivirus', 'malware'],
        'weight': 1.0
    },
    'network': {
        'keywords': ['network', 'internet', 'wifi', 'wireless', 'ethernet', 'connection',
                     'vpn', 'lan', 'wan', 'router', 'switch', 'bandwidth', 'slow internet',
                     'no internet', 'disconnected', 'ping', 'latency', 'timeout', 'ip address',
                     'dns', 'firewall', 'proxy', 'connectivity'],
        'weight': 1.0
    },
    'email': {
        'keywords': ['email', 'outlook', 'mail', 'inbox', 'smtp', 'imap', 'calendar',
                     'meeting', 'attachment', 'sending', 'receiving', 'spam', 'signature',
                     'distribution list', 'contacts', 'exchange', 'webmail', 'password email'],
        'weight': 1.0
    },
    'access': {
        'keywords': ['password', 'login', 'access', 'locked', 'account', 'permission',
                     'unauthorized', 'denied', 'credentials', 'username', 'forgot password',
                     'reset password', 'two factor', '2fa', 'active directory', 'ad account',
                     'domain', 'sso', 'single sign on', 'remote access', 'rdp'],
        'weight': 1.0
    },
    'printer': {
        'keywords': ['printer', 'print', 'printing', 'toner', 'ink', 'paper jam', 'scanner',
                     'scan', 'copier', 'fax', 'queue', 'spooler', 'driver printer'],
        'weight': 1.0
    },
    'cybersecurity': {
        'keywords': ['virus', 'malware', 'ransomware', 'phishing', 'hack', 'hacked',
                     'security breach', 'suspicious', 'spam email', 'data breach', 'stolen',
                     'unauthorized access', 'threat', 'attack', 'encrypted files'],
        'weight': 1.5  # Higher weight — security issues are critical
    },
    'other': {
        'keywords': ['other', 'general', 'miscellaneous', 'question', 'help', 'support'],
        'weight': 0.5
    }
}

PRIORITY_SIGNALS = {
    'critical': {
        'keywords': ['urgent', 'critical', 'emergency', 'down', 'outage', 'everyone',
                     'all staff', 'whole office', 'entire department', 'cannot work',
                     'business stopped', 'production down', 'server down', 'system down',
                     'security breach', 'hacked', 'ransomware', 'data loss'],
        'score': 100
    },
    'high': {
        'keywords': ['important', 'affecting', 'multiple', 'several users', 'team cannot',
                     'deadline', 'meeting', 'presentation', 'client', 'management',
                     'director', 'not working', 'completely broken', 'failed'],
        'score': 60
    },
    'medium': {
        'keywords': ['issue', 'problem', 'need', 'request', 'slow', 'intermittent',
                     'sometimes', 'occasionally', 'workaround', 'inconvenient'],
        'score': 40
    },
    'low': {
        'keywords': ['minor', 'small', 'whenever', 'convenience', 'nice to have',
                     'not urgent', 'low priority', 'when possible'],
        'score': 20
    }
}


def classify_ticket(title: str, description: str) -> dict:
    """
    AI ticket categorization with confidence scores.
    Returns category, priority, confidence, and routing suggestion.
    """
    text = (title + ' ' + description).lower()
    text = re.sub(r'[^\w\s]', ' ', text)
    words = text.split()

    # Score each category
    category_scores = {}
    for category, config in CATEGORY_KEYWORDS.items():
        score = 0
        matched_keywords = []
        for keyword in config['keywords']:
            if keyword in text:
                kw_weight = len(keyword.split()) * config['weight']
                score += kw_weight
                matched_keywords.append(keyword)
        category_scores[category] = {'score': score, 'matched': matched_keywords}

    # Find best category
    best_category = max(category_scores, key=lambda k: category_scores[k]['score'])
    best_score = category_scores[best_category]['score']

    # Calculate confidence (0-100)
    total_score = sum(v['score'] for v in category_scores.values())
    confidence = round((best_score / total_score * 100) if total_score > 0 else 0, 1)

    # If confidence too low, default to 'other'
    if confidence < 15:
        best_category = 'other'
        confidence = 0.0

    # Score priority
    priority_scores = {}
    for priority, config in PRIORITY_SIGNALS.items():
        score = sum(config['score'] for kw in config['keywords'] if kw in text)
        priority_scores[priority] = score

    best_priority = max(priority_scores, key=lambda k: priority_scores[k])
    if max(priority_scores.values()) == 0:
        best_priority = 'medium'

    # Cybersecurity always critical
    if best_category == 'cybersecurity':
        best_priority = 'critical'

    # Routing suggestion
    routing = {
        'hardware': 'Hardware Support Team',
        'software': 'Software Support Team',
        'network': 'Network Infrastructure Team',
        'email': 'Email & Communication Team',
        'access': 'Identity & Access Management Team',
        'printer': 'Hardware Support Team',
        'cybersecurity': 'Cybersecurity Response Team — IMMEDIATE',
        'other': 'General ICT Support',
    }

    sla_hours = {'critical': 2, 'high': 8, 'medium': 24, 'low': 48}

    return {
        'category': best_category,
        'priority': best_priority,
        'confidence': confidence,
        'matched_keywords': category_scores[best_category]['matched'][:5],
        'routing': routing.get(best_category, 'General ICT Support'),
        'sla_hours': sla_hours.get(best_priority, 24),
        'all_category_scores': {k: round(v['score'], 2) for k, v in category_scores.items()},
        'troubleshooting_steps': get_troubleshooting_steps(best_category),
        'suggested_resolution': get_suggested_resolution(best_category),
    }


def get_troubleshooting_steps(category: str) -> list:
    steps = {
        'hardware': [
            'Restart the device and check if the issue persists',
            'Check all physical cable connections',
            'Run Windows hardware diagnostics (Settings > Update & Security > Troubleshoot)',
            'Check Device Manager for error flags',
            'Run CrystalDiskInfo for disk health assessment',
        ],
        'software': [
            'Restart the application',
            'Run the application as Administrator',
            'Clear application cache and temporary files',
            'Check for pending Windows or application updates',
            'Uninstall and reinstall the application from the software center',
        ],
        'network': [
            'Check physical network cable connections',
            'Run: ipconfig /release then ipconfig /renew in Command Prompt',
            'Flush DNS: ipconfig /flushdns',
            'Restart your network adapter from Device Manager',
            'Test connectivity: ping 8.8.8.8 and document results',
        ],
        'email': [
            'Check internet connectivity first',
            'Restart Outlook and check if the issue persists',
            'Repair Outlook profile: Control Panel > Mail > Email Accounts',
            'Clear Outlook cache: delete files in %localappdata%/Microsoft/Outlook',
            'Check mailbox quota — full mailbox prevents sending/receiving',
        ],
        'access': [
            'Verify Caps Lock is off when entering password',
            'Use the self-service password reset portal',
            'Contact your line manager to confirm account status',
            'Check VPN connection if accessing remotely',
            'Contact ICT admin to unlock Active Directory account',
        ],
        'printer': [
            'Check printer power and connection cables',
            'Clear all paper jams from all trays and access panels',
            'Restart Print Spooler: Services > Print Spooler > Restart',
            'Delete all pending print jobs from the print queue',
            'Uninstall and reinstall printer drivers from manufacturer website',
        ],
        'cybersecurity': [
            'DO NOT click any suspicious links or attachments',
            'DISCONNECT the device from the network immediately',
            'DO NOT turn off the computer — preserve forensic evidence',
            'Contact the Cybersecurity Response Team immediately',
            'Document everything you observed before the incident',
        ],
        'other': [
            'Restart your computer',
            'Check for Windows updates',
            'Clear browser cache and cookies',
            'Contact ICT helpdesk with detailed description',
            'Document any error messages with screenshots',
        ]
    }
    return steps.get(category, steps['other'])


def get_suggested_resolution(category: str) -> str:
    resolutions = {
        'hardware': 'Run full hardware diagnostics. Check Device Manager for driver conflicts. If physical damage is confirmed, initiate hardware replacement request through asset management.',
        'software': 'Attempt repair installation first. If unsuccessful, perform clean uninstall using Revo Uninstaller, then reinstall latest version from the approved software catalog.',
        'network': 'Release and renew IP address. Flush DNS cache. If issue persists across multiple devices, escalate to network team for switch port and VLAN investigation.',
        'email': 'Repair Outlook profile through Mail settings in Control Panel. If Exchange connectivity is confirmed broken, check transport rules and mailbox health in Exchange Admin Center.',
        'access': 'Unlock account and force password reset in Active Directory Users and Computers. Verify group membership and ensure account is in correct OUs for the required resource access.',
        'printer': 'Clear print spooler service and delete spool files in C:/Windows/System32/spool/PRINTERS. Reinstall drivers using the print server shared driver package.',
        'cybersecurity': 'ISOLATE immediately. Preserve memory dump if ransomware suspected. Engage incident response protocol. Notify CISO. Document all indicators of compromise.',
        'other': 'Review Windows Event Viewer for error codes. Cross-reference with known issues in knowledge base. Escalate to specialist team if standard troubleshooting fails.',
    }
    return resolutions.get(category, resolutions['other'])


def detect_incidents(window_minutes: int = 30, threshold: int = 3) -> list:
    """
    Detect potential incidents by finding clusters of similar tickets
    created within a time window. Groups tickets by category and location.
    """
    from .models import Ticket

    cutoff = timezone.now() - timedelta(minutes=window_minutes)
    recent_tickets = Ticket.objects.filter(
        created_at__gte=cutoff,
        status__in=['new', 'assigned', 'in_progress']
    ).select_related('created_by', 'department')

    # Group by category
    category_groups = defaultdict(list)
    for ticket in recent_tickets:
        category_groups[ticket.category].append(ticket)

    incidents = []
    for category, tickets in category_groups.items():
        if len(tickets) >= threshold:
            # This is a potential incident
            incidents.append({
                'category': category,
                'ticket_count': len(tickets),
                'ticket_ids': [t.id for t in tickets],
                'ticket_numbers': [t.ticket_number for t in tickets],
                'titles': [t.title for t in tickets],
                'detected_at': timezone.now().isoformat(),
                'severity': 'critical' if len(tickets) >= 5 else 'high',
                'suggested_action': f'Possible {category} outage detected. {len(tickets)} tickets in last {window_minutes} minutes. Consider creating a parent incident ticket and linking all related tickets.',
                'window_minutes': window_minutes,
            })

    return incidents


def get_predictive_analytics() -> dict:
    """
    Generate predictive analytics from ticket history.
    Identifies trends, peak times, and at-risk SLA tickets.
    """
    from .models import Ticket
    from django.db.models import Count
    from datetime import date

    now = timezone.now()
    today = now.date()

    # Last 30 days of data
    last_30 = Ticket.objects.filter(created_at__gte=now - timedelta(days=30))
    last_7 = Ticket.objects.filter(created_at__gte=now - timedelta(days=7))

    # Daily volumes last 7 days
    daily_volumes = []
    for i in range(6, -1, -1):
        day = today - timedelta(days=i)
        count = Ticket.objects.filter(created_at__date=day).count()
        resolved = Ticket.objects.filter(resolved_at__date=day).count()
        daily_volumes.append({
            'date': day.strftime('%a %d'),
            'created': count,
            'resolved': resolved,
            'backlog': count - resolved,
        })

    # Average daily volume (last 30 days)
    avg_daily = last_30.count() / 30 if last_30.count() > 0 else 0

    # Predict tomorrow's volume (simple moving average)
    last_7_avg = last_7.count() / 7 if last_7.count() > 0 else 0
    predicted_tomorrow = round(last_7_avg * 1.05)  # Slight growth factor

    # Peak category
    category_counts = list(last_30.values('category').annotate(count=Count('id')).order_by('-count'))
    peak_category = category_counts[0]['category'] if category_counts else 'unknown'

    # At-risk tickets (SLA deadline within 2 hours)
    at_risk = Ticket.objects.filter(
        status__in=['new', 'assigned', 'in_progress'],
        sla_deadline__gte=now,
        sla_deadline__lte=now + timedelta(hours=2),
        sla_breached=False,
    ).count()

    # Already breached
    breached = Ticket.objects.filter(
        status__in=['new', 'assigned', 'in_progress'],
        sla_breached=True,
    ).count()

    # Resolution rate trend
    last_month_resolved = Ticket.objects.filter(
        resolved_at__gte=now - timedelta(days=30),
        status__in=['resolved', 'closed']
    ).count()
    resolution_rate = round((last_month_resolved / last_30.count() * 100) if last_30.count() > 0 else 0, 1)

    # Busiest day of week (from last 30 days)
    day_counts = defaultdict(int)
    for ticket in last_30:
        day_counts[ticket.created_at.strftime('%A')] += 1
    busiest_day = max(day_counts, key=day_counts.get) if day_counts else 'Monday'

    # Category trend (is it growing or shrinking)
    prev_14 = Ticket.objects.filter(
        created_at__gte=now - timedelta(days=30),
        created_at__lt=now - timedelta(days=14),
    ).values('category').annotate(count=Count('id'))
    curr_14 = Ticket.objects.filter(
        created_at__gte=now - timedelta(days=14),
    ).values('category').annotate(count=Count('id'))

    prev_map = {x['category']: x['count'] for x in prev_14}
    curr_map = {x['category']: x['count'] for x in curr_14}

    trends = []
    for cat in set(list(prev_map.keys()) + list(curr_map.keys())):
        prev = prev_map.get(cat, 0)
        curr = curr_map.get(cat, 0)
        if prev > 0:
            change = round(((curr - prev) / prev) * 100, 1)
            trends.append({'category': cat, 'change_pct': change, 'current': curr, 'previous': prev})

    trends.sort(key=lambda x: abs(x['change_pct']), reverse=True)

    return {
        'daily_volumes': daily_volumes,
        'avg_daily_volume': round(avg_daily, 1),
        'predicted_tomorrow': predicted_tomorrow,
        'peak_category': peak_category,
        'at_risk_sla': at_risk,
        'sla_breached': breached,
        'resolution_rate_30d': resolution_rate,
        'busiest_day': busiest_day,
        'category_trends': trends[:5],
        'total_last_30d': last_30.count(),
        'generated_at': now.isoformat(),
    }


def get_technician_analytics() -> list:
    """
    Comprehensive technician performance analytics.
    """
    from django.contrib.auth import get_user_model
    from .models import Ticket
    from django.db.models import Avg, Count

    User = get_user_model()
    technicians = User.objects.filter(role='technician', is_active=True)
    now = timezone.now()
    last_30 = now - timedelta(days=30)

    results = []
    for tech in technicians:
        all_tickets = Ticket.objects.filter(assigned_to=tech)
        recent = all_tickets.filter(created_at__gte=last_30)
        resolved = all_tickets.filter(status__in=['resolved', 'closed'])
        recent_resolved = resolved.filter(resolved_at__gte=last_30)

        # Resolution time stats
        durations = []
        for t in resolved:
            if t.resolved_at and t.created_at:
                hours = (t.resolved_at - t.created_at).total_seconds() / 3600
                durations.append(hours)

        avg_resolution = round(sum(durations) / len(durations), 1) if durations else None
        min_resolution = round(min(durations), 1) if durations else None
        max_resolution = round(max(durations), 1) if durations else None

        # Rating stats
        ratings = [t.rating for t in resolved if t.rating]
        avg_rating = round(sum(ratings) / len(ratings), 2) if ratings else None

        # SLA compliance
        sla_breached = all_tickets.filter(sla_breached=True).count()
        sla_compliance = round(((resolved.count() - sla_breached) / resolved.count() * 100) if resolved.count() > 0 else 100, 1)

        # First response time (time to first comment on ticket)
        first_response_times = []
        for ticket in all_tickets[:20]:
            first_comment = ticket.comments.filter(user=tech).order_by('timestamp').first()
            if first_comment and ticket.created_at:
                hours = (first_comment.timestamp - ticket.created_at).total_seconds() / 3600
                first_response_times.append(hours)
        avg_first_response = round(sum(first_response_times) / len(first_response_times), 1) if first_response_times else None

        # Workload trend (this week vs last week)
        this_week = all_tickets.filter(created_at__gte=now - timedelta(days=7)).count()
        last_week = all_tickets.filter(
            created_at__gte=now - timedelta(days=14),
            created_at__lt=now - timedelta(days=7)
        ).count()
        workload_trend = 'up' if this_week > last_week else 'down' if this_week < last_week else 'stable'

        # Category breakdown
        category_breakdown = list(
            all_tickets.values('category').annotate(count=Count('id')).order_by('-count')[:3]
        )

        # Performance score (composite)
        score = 0
        if avg_rating:
            score += (avg_rating / 5) * 40  # 40% weight
        if sla_compliance:
            score += (sla_compliance / 100) * 40  # 40% weight
        if resolved.count() > 0:
            res_rate = resolved.count() / all_tickets.count() if all_tickets.count() > 0 else 0
            score += res_rate * 20  # 20% weight

        results.append({
            'id': tech.id,
            'name': tech.get_full_name() or tech.username,
            'username': tech.username,
            'email': tech.email,
            'is_available': tech.is_available,
            'total_assigned': all_tickets.count(),
            'total_resolved': resolved.count(),
            'pending': all_tickets.filter(status__in=['assigned', 'in_progress']).count(),
            'resolution_rate': round((resolved.count() / all_tickets.count() * 100) if all_tickets.count() > 0 else 0, 1),
            'avg_resolution_hours': avg_resolution,
            'min_resolution_hours': min_resolution,
            'max_resolution_hours': max_resolution,
            'avg_first_response_hours': avg_first_response,
            'avg_rating': avg_rating,
            'rating_count': len(ratings),
            'sla_breached': sla_breached,
            'sla_compliance_pct': sla_compliance,
            'recent_30d_assigned': recent.count(),
            'recent_30d_resolved': recent_resolved.count(),
            'workload_trend': workload_trend,
            'this_week': this_week,
            'last_week': last_week,
            'category_breakdown': category_breakdown,
            'performance_score': round(score, 1),
        })

    results.sort(key=lambda x: x['performance_score'], reverse=True)
    return results