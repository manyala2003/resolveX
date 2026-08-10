import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function TechnicianRemote() {
    const [user, setUser] = useState(null);
    const [sessions, setSessions] = useState([]);
    const [history, setHistory] = useState([]);
    const [activeSession, setActiveSession] = useState(null);
    const [status, setStatus] = useState('idle');
    const [messages, setMessages] = useState([]);
    const [chatInput, setChatInput] = useState('');
    const [controlEnabled, setControlEnabled] = useState(false);
    const [loading, setLoading] = useState(true);
    const [elapsed, setElapsed] = useState(0);

    const wsRef = useRef(null);
    const ticketWsRef = useRef(null);
    const pcRef = useRef(null);
    const remoteVideoRef = useRef(null);
    const timerRef = useRef(null);
    const chatBottomRef = useRef(null);
    const overlayRef = useRef(null);

    // IMPORTANT: only ONE declaration
    const iceCandidateQueueRef = useRef([]);

    const navigate = useNavigate();
    const toast = useToast();

    const logout = () => {
        localStorage.clear();
        window.location.href = '/login';
    };

    /*
     * Load technician data and sessions
     */
    useEffect(() => {
        const theme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', theme);

        const initialize = async () => {
            try {
                const [userResponse, sessionsResponse, historyResponse] =
                    await Promise.all([
                        api.get('/auth/me/'),
                        api.get('/remote/sessions/'),
                        api.get('/remote/sessions/history/'),
                    ]);

                const currentUser = userResponse.data;

                if (!['technician', 'admin'].includes(currentUser.role)) {
                    navigate('/dashboard');
                    return;
                }

                setUser(currentUser);
                setSessions(sessionsResponse.data);
                setHistory(historyResponse.data.slice(0, 10));
            } catch (error) {
                console.error('Failed to initialize remote support:', error);
                navigate('/login');
            } finally {
                setLoading(false);
            }
        };

        initialize();

        /*
         * Listen for new remote support requests.
         */
        try {
            const ticketWs = new WebSocket(
                'ws://127.0.0.1:8000/ws/tickets/'
            );

            ticketWsRef.current = ticketWs;

            ticketWs.onopen = () => {
                console.log('Ticket WebSocket connected');
            };

            ticketWs.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);

                    if (data.type === 'remote_session_request') {
                        toast?.info(
                            `New remote support request from ${data.employee_name}`
                        );

                        loadSessions();
                    }
                } catch (error) {
                    console.error(
                        'Ticket WebSocket message error:',
                        error
                    );
                }
            };

            ticketWs.onerror = (error) => {
                console.error(
                    'Ticket WebSocket error:',
                    error
                );
            };

            ticketWs.onclose = () => {
                console.log('Ticket WebSocket closed');
            };
        } catch (error) {
            console.error(
                'Unable to create ticket WebSocket:',
                error
            );
        }

        const poll = setInterval(() => {
            loadSessions();
        }, 15000);

        return () => {
            ticketWsRef.current?.close();
            clearInterval(poll);
            clearInterval(timerRef.current);
        };
    }, [navigate]);

    /*
     * Scroll chat to bottom.
     */
    useEffect(() => {
        chatBottomRef.current?.scrollIntoView({
            behavior: 'smooth',
        });
    }, [messages]);

    /*
     * Session timer.
     */
    useEffect(() => {
        clearInterval(timerRef.current);

        if (status === 'active') {
            timerRef.current = setInterval(() => {
                setElapsed((value) => value + 1);
            }, 1000);
        }

        return () => {
            clearInterval(timerRef.current);
        };
    }, [status]);

    const formatTime = (seconds) => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;

        return `${String(minutes).padStart(2, '0')}:${String(
            remainingSeconds
        ).padStart(2, '0')}`;
    };

    /*
     * Load sessions.
     */
    const loadSessions = async () => {
        try {
            const [sessionsResponse, historyResponse] =
                await Promise.all([
                    api.get('/remote/sessions/'),
                    api.get('/remote/sessions/history/'),
                ]);

            setSessions(sessionsResponse.data);
            setHistory(historyResponse.data.slice(0, 10));
        } catch (error) {
            console.error(
                'Failed to load remote sessions:',
                error
            );
        }
    };

    /*
     * Accept remote session.
     */
    const acceptSession = async (session) => {
        setStatus('connecting');
        setElapsed(0);
        setMessages([]);
        setControlEnabled(false);

        // Clear any ICE candidates left from a previous session.
        iceCandidateQueueRef.current = [];

        try {
            const response = await api.patch(
                `/remote/sessions/${session.session_id}/accept/`
            );

            setActiveSession(response.data);

            connectWS(session.session_id);

            toast?.success(
                'Session accepted — waiting for screen share…'
            );
        } catch (error) {
            console.error(
                'Failed to accept session:',
                error
            );

            toast?.error(
                'Failed to accept session.'
            );

            setStatus('idle');
        }
    };

    /*
     * Decline remote session.
     */
    const declineSession = async (session) => {
        try {
            await api.patch(
                `/remote/sessions/${session.session_id}/decline/`
            );

            toast?.info('Session declined');

            await loadSessions();
        } catch (error) {
            console.error(
                'Failed to decline session:',
                error
            );

            toast?.error(
                'Failed to decline session.'
            );
        }
    };

    /*
     * Connect technician to the remote-support WebSocket.
     */
    const connectWS = (sessionId) => {
        // Close an old connection if one exists.
        if (wsRef.current) {
            try {
                wsRef.current.close();
            } catch (_) {}
        }

        const ws = new WebSocket(
            `ws://127.0.0.1:8000/ws/remote/${sessionId}/`
        );

        wsRef.current = ws;

        ws.onopen = () => {
            console.log(
                'Technician WS connected:',
                sessionId
            );
        };

        ws.onmessage = async (event) => {
            try {
                const data = JSON.parse(event.data);

                console.log(
                    'Technician received:',
                    data.type
                );

                /*
                 * Employee sent WebRTC offer.
                 */
                if (data.type === 'webrtc_offer') {
                    console.log(
                        'Got WebRTC offer, creating answer...'
                    );

                    setStatus('active');

                    await handleOffer(data.sdp);
                }

                /*
                 * Employee sent ICE candidate.
                 */
                if (data.type === 'webrtc_ice') {
                    console.log(
                        'Got ICE candidate'
                    );

                    try {
                        if (
                            pcRef.current &&
                            pcRef.current.remoteDescription
                        ) {
                            await pcRef.current.addIceCandidate(
                                new RTCIceCandidate(
                                    data.candidate
                                )
                            );
                        } else {
                            iceCandidateQueueRef.current.push(
                                data.candidate
                            );

                            console.log(
                                'ICE candidate queued'
                            );
                        }
                    } catch (error) {
                        console.error(
                            'ICE candidate error:',
                            error
                        );
                    }
                }

                /*
                 * Remote control granted.
                 */
                if (data.type === 'grant_control') {
                    setControlEnabled(true);

                    toast?.success(
                        'Remote control granted'
                    );
                }

                /*
                 * Remote control revoked.
                 */
                if (data.type === 'revoke_control') {
                    setControlEnabled(false);

                    toast?.warning(
                        'Remote control revoked'
                    );
                }

                /*
                 * Session ended.
                 */
                if (
                    data.type === 'session_ended' ||
                    data.type === 'peer_left'
                ) {
                    handleSessionEnded();
                }

                /*
                 * Chat message.
                 */
                if (data.type === 'chat_message') {
                    setMessages((previous) => [
                        ...previous,
                        {
                            sender:
                                data.sender_name ||
                                'Employee',
                            message: data.message,
                            ts: new Date().toLocaleTimeString(),
                        },
                    ]);
                }
            } catch (error) {
                console.error(
                    'Remote WebSocket message error:',
                    error
                );
            }
        };

        ws.onerror = (error) => {
            console.error(
                'Technician WS error:',
                error
            );
        };

        ws.onclose = () => {
            console.log(
                'Technician WS closed'
            );
        };
    };

    /*
     * Handle WebRTC offer.
     */
    const handleOffer = async (sdp) => {
        try {
            // Close an old peer connection.
            if (pcRef.current) {
                try {
                    pcRef.current.close();
                } catch (_) {}
            }

            const pc = new RTCPeerConnection({
                iceServers: [
                    {
                        urls: 'stun:stun.l.google.com:19302',
                    },
                    {
                        urls: 'stun:stun1.l.google.com:19302',
                    },
                ],
            });

            pcRef.current = pc;

            /*
             * Remote screen stream.
             */
            pc.ontrack = (event) => {
                console.log(
                    'Got remote track:',
                    event.track.kind,
                    event.streams.length
                );

                if (
                    event.streams &&
                    event.streams[0] &&
                    remoteVideoRef.current
                ) {
                    const stream = event.streams[0];

                    remoteVideoRef.current.srcObject =
                        stream;

                    remoteVideoRef.current
                        .play()
                        .then(() => {
                            console.log(
                                'Remote video playing'
                            );
                        })
                        .catch((error) => {
                            console.error(
                                'Video play error:',
                                error
                            );
                        });
                }
            };

            /*
             * Send technician ICE candidates to employee.
             */
            pc.onicecandidate = (event) => {
                if (
                    event.candidate &&
                    wsRef.current &&
                    wsRef.current.readyState === WebSocket.OPEN
                ) {
                    wsRef.current.send(
                        JSON.stringify({
                            type: 'webrtc_ice',
                            candidate:
                                event.candidate,
                        })
                    );
                }
            };

            pc.onconnectionstatechange = () => {
                console.log(
                    'Technician PC state:',
                    pc.connectionState
                );

                if (
                    pc.connectionState === 'connected'
                ) {
                    console.log(
                        'WebRTC connection established'
                    );

                    setStatus('active');
                }

                if (
                    pc.connectionState === 'failed'
                ) {
                    console.error(
                        'WebRTC connection failed'
                    );

                    toast?.error(
                        'Remote screen connection failed.'
                    );
                }

                if (
                    pc.connectionState === 'disconnected'
                ) {
                    console.warn(
                        'WebRTC disconnected'
                    );
                }
            };

            pc.oniceconnectionstatechange = () => {
                console.log(
                    'Technician ICE state:',
                    pc.iceConnectionState
                );
            };

            /*
             * Set employee's offer.
             */
            await pc.setRemoteDescription(
                new RTCSessionDescription(sdp)
            );

            /*
             * Apply ICE candidates that arrived
             * before the remote description.
             */
            if (
                iceCandidateQueueRef.current.length > 0
            ) {
                console.log(
                    'Applying queued ICE candidates:',
                    iceCandidateQueueRef.current.length
                );

                for (
                    const candidate of
                    iceCandidateQueueRef.current
                ) {
                    try {
                        await pc.addIceCandidate(
                            new RTCIceCandidate(
                                candidate
                            )
                        );
                    } catch (error) {
                        console.error(
                            'Failed to apply queued ICE:',
                            error
                        );
                    }
                }

                iceCandidateQueueRef.current = [];
            }

            /*
             * Create answer.
             */
            const answer =
                await pc.createAnswer();

            await pc.setLocalDescription(answer);

            console.log(
                'Sending WebRTC answer...'
            );

            if (
                wsRef.current &&
                wsRef.current.readyState ===
                    WebSocket.OPEN
            ) {
                wsRef.current.send(
                    JSON.stringify({
                        type: 'webrtc_answer',
                        sdp: answer,
                    })
                );
            }
        } catch (error) {
            console.error(
                'WebRTC offer handling failed:',
                error
            );

            toast?.error(
                'Failed to establish screen sharing.'
            );
        }
    };

    /*
     * End session.
     */
    const endSession = async () => {
        if (!activeSession) {
            return;
        }

        try {
            await api.patch(
                `/remote/sessions/${activeSession.session_id}/end/`
            );
        } catch (error) {
            console.error(
                'Failed to end session:',
                error
            );
        }

        cleanup();
    };

    /*
     * Employee ended session.
     */
    const handleSessionEnded = () => {
        toast?.info(
            'Employee ended the session'
        );

        cleanup();
    };

    /*
     * Clean up WebRTC/WebSocket/session state.
     */
    const cleanup = () => {
        clearInterval(timerRef.current);

        if (pcRef.current) {
            try {
                pcRef.current.close();
            } catch (_) {}

            pcRef.current = null;
        }

        if (wsRef.current) {
            try {
                wsRef.current.close();
            } catch (_) {}

            wsRef.current = null;
        }

        if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = null;
        }

        iceCandidateQueueRef.current = [];

        setStatus('idle');
        setActiveSession(null);
        setControlEnabled(false);
        setMessages([]);
        setElapsed(0);

        loadSessions();
    };

    /*
     * Send mouse movement/click events.
     */
    const handleOverlayMouse = (event) => {
        if (
            !controlEnabled ||
            !overlayRef.current ||
            !wsRef.current ||
            wsRef.current.readyState !==
                WebSocket.OPEN
        ) {
            return;
        }

        const rect =
            overlayRef.current.getBoundingClientRect();

        const x =
            event.clientX - rect.left;

        const y =
            event.clientY - rect.top;

        const type =
            event.type === 'mousemove'
                ? 'mouse_move'
                : 'mouse_click';

        wsRef.current.send(
            JSON.stringify({
                type,
                x,
                y,
                targetWidth: rect.width,
                targetHeight: rect.height,
                button: event.button || 0,
            })
        );
    };

    /*
     * Send scroll events.
     */
    const handleOverlayScroll = (event) => {
        if (
            !controlEnabled ||
            !wsRef.current ||
            wsRef.current.readyState !==
                WebSocket.OPEN
        ) {
            return;
        }

        wsRef.current.send(
            JSON.stringify({
                type: 'mouse_scroll',
                deltaY: event.deltaY,
            })
        );
    };

    /*
     * Send keyboard events.
     */
    const handleOverlayKey = (event) => {
        if (
            !controlEnabled ||
            !wsRef.current ||
            wsRef.current.readyState !==
                WebSocket.OPEN
        ) {
            return;
        }

        wsRef.current.send(
            JSON.stringify({
                type:
                    event.type === 'keydown'
                        ? 'key_down'
                        : 'key_up',
                key: event.key,
                code: event.code,
                modifiers: {
                    ctrl: event.ctrlKey,
                    shift: event.shiftKey,
                    alt: event.altKey,
                },
            })
        );
    };

    /*
     * Send chat message.
     */
    const sendChat = () => {
        const message =
            chatInput.trim();

        if (
            !message ||
            !wsRef.current ||
            wsRef.current.readyState !==
                WebSocket.OPEN
        ) {
            return;
        }

        wsRef.current.send(
            JSON.stringify({
                type: 'chat_message',
                message,
                sender_name:
                    user?.first_name ||
                    user?.username ||
                    'Technician',
                sender_role: 'technician',
            })
        );

        setMessages((previous) => [
            ...previous,
            {
                sender: 'You',
                message,
                ts: new Date().toLocaleTimeString(),
                self: true,
            },
        ]);

        setChatInput('');
    };

    /*
     * Request remote control.
     */
    const requestControl = () => {
        if (
            !wsRef.current ||
            wsRef.current.readyState !==
                WebSocket.OPEN
        ) {
            toast?.error(
                'Session connection is not available.'
            );
            return;
        }

        wsRef.current.send(
            JSON.stringify({
                type: 'request_control',
            })
        );

        toast?.info(
            'Control request sent to employee'
        );
    };

    const pendingSessions = sessions.filter(
        (session) =>
            session.status === 'pending'
    );

    const otherActiveSessions = sessions.filter(
        (session) =>
            session.status === 'active' &&
            session.technician !== user?.id
    );

    /*
     * Loading screen.
     */
    if (loading) {
        return (
            <div
                className="main-content"
                style={{
                    marginLeft: 240,
                    minHeight: '100vh',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <Spinner
                    size={36}
                    color="var(--amber)"
                />
            </div>
        );
    }

    return (
        <div>
            <Sidebar />

            <div
                className="main-content"
                style={{
                    marginLeft: 240,
                    minHeight: '100vh',
                }}
            >
                <div className="page">
                    {/* HEADER */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent:
                                'space-between',
                            alignItems: 'center',
                            marginBottom: 20,
                        }}
                    >
                        <div>
                            <h1
                                style={{
                                    fontSize: 22,
                                    fontWeight: 700,
                                    marginBottom: 5,
                                }}
                            >
                                Remote Support
                            </h1>

                            <p
                                style={{
                                    fontSize: 12,
                                    color: 'var(--text-3)',
                                    fontFamily:
                                        'var(--font-mono)',
                                }}
                            >
                                {status === 'active'
                                    ? `Active session — ${formatTime(
                                          elapsed
                                      )}`
                                    : `${pendingSessions.length} pending request(s)`}
                            </p>
                        </div>

                        {status === 'active' && (
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems:
                                        'center',
                                    gap: 8,
                                    padding:
                                        '6px 12px',
                                    background:
                                        'var(--green-bg)',
                                    borderRadius:
                                        'var(--r-sm)',
                                    border:
                                        '1px solid var(--green-border)',
                                }}
                            >
                                <span
                                    style={{
                                        width: 7,
                                        height: 7,
                                        borderRadius:
                                            '50%',
                                        background:
                                            'var(--green)',
                                        display:
                                            'inline-block',
                                    }}
                                />

                                <span
                                    style={{
                                        fontSize: 12,
                                        fontWeight: 600,
                                        color:
                                            'var(--green)',
                                        fontFamily:
                                            'var(--font-mono)',
                                    }}
                                >
                                    {formatTime(
                                        elapsed
                                    )}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* IDLE */}
                    {status === 'idle' && (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns:
                                    '1fr 300px',
                                gap: 16,
                            }}
                        >
                            <div>
                                {/* Pending requests */}
                                <div
                                    className="card"
                                    style={{
                                        overflow:
                                            'hidden',
                                        marginBottom:
                                            16,
                                    }}
                                >
                                    <div
                                        style={{
                                            padding:
                                                '12px 16px',
                                            borderBottom:
                                                '1px solid var(--border)',
                                            display:
                                                'flex',
                                            justifyContent:
                                                'space-between',
                                            alignItems:
                                                'center',
                                        }}
                                    >
                                        <p
                                            style={{
                                                fontSize: 13,
                                                fontWeight:
                                                    600,
                                            }}
                                        >
                                            Pending requests
                                        </p>

                                        <button
                                            onClick={
                                                loadSessions
                                            }
                                            className="btn btn-ghost btn-sm"
                                        >
                                            Refresh
                                        </button>
                                    </div>

                                    {pendingSessions.length ===
                                    0 ? (
                                        <div
                                            style={{
                                                padding:
                                                    32,
                                                textAlign:
                                                    'center',
                                            }}
                                        >
                                            <p
                                                style={{
                                                    fontSize: 13,
                                                    color:
                                                        'var(--text-3)',
                                                }}
                                            >
                                                No pending
                                                requests
                                                right now.
                                            </p>
                                        </div>
                                    ) : (
                                        pendingSessions.map(
                                            (session) => (
                                                <div
                                                    key={
                                                        session.session_id
                                                    }
                                                    style={{
                                                        padding:
                                                            '14px 16px',
                                                        borderBottom:
                                                            '1px solid var(--border)',
                                                        display:
                                                            'flex',
                                                        justifyContent:
                                                            'space-between',
                                                        alignItems:
                                                            'center',
                                                    }}
                                                >
                                                    <div>
                                                        <p
                                                            style={{
                                                                fontSize: 13,
                                                                fontWeight:
                                                                    600,
                                                                marginBottom:
                                                                    3,
                                                            }}
                                                        >
                                                            {
                                                                session.employee_name
                                                            }
                                                        </p>

                                                        <p
                                                            style={{
                                                                fontSize: 11,
                                                                color:
                                                                    'var(--text-3)',
                                                                fontFamily:
                                                                    'var(--font-mono)',
                                                            }}
                                                        >
                                                            {session.ticket_number
                                                                ? `Ticket: ${session.ticket_number}`
                                                                : 'General support'}
                                                            {' · '}
                                                            {new Date(
                                                                session.created_at
                                                            ).toLocaleTimeString()}
                                                        </p>
                                                    </div>

                                                    <div
                                                        style={{
                                                            display:
                                                                'flex',
                                                            gap: 6,
                                                        }}
                                                    >
                                                        <button
                                                            onClick={() =>
                                                                acceptSession(
                                                                    session
                                                                )
                                                            }
                                                            className="btn btn-amber btn-sm"
                                                        >
                                                            Accept
                                                        </button>

                                                        <button
                                                            onClick={() =>
                                                                declineSession(
                                                                    session
                                                                )
                                                            }
                                                            className="btn btn-ghost btn-sm"
                                                            style={{
                                                                color:
                                                                    'var(--red)',
                                                            }}
                                                        >
                                                            Decline
                                                        </button>
                                                    </div>
                                                </div>
                                            )
                                        )
                                    )}
                                </div>

                                {/* Sessions handled by others */}
                                {otherActiveSessions.length >
                                    0 && (
                                    <div
                                        className="card"
                                        style={{
                                            overflow:
                                                'hidden',
                                            marginBottom:
                                                16,
                                        }}
                                    >
                                        <div
                                            style={{
                                                padding:
                                                    '12px 16px',
                                                borderBottom:
                                                    '1px solid var(--border)',
                                            }}
                                        >
                                            <p
                                                style={{
                                                    fontSize: 13,
                                                    fontWeight:
                                                        600,
                                                }}
                                            >
                                                Sessions
                                                handled by
                                                others
                                            </p>
                                        </div>

                                        {otherActiveSessions.map(
                                            (session) => (
                                                <div
                                                    key={
                                                        session.session_id
                                                    }
                                                    style={{
                                                        padding:
                                                            '12px 16px',
                                                        borderBottom:
                                                            '1px solid var(--border)',
                                                        display:
                                                            'flex',
                                                        justifyContent:
                                                            'space-between',
                                                    }}
                                                >
                                                    <div>
                                                        <p
                                                            style={{
                                                                fontSize: 12.5,
                                                                fontWeight:
                                                                    500,
                                                            }}
                                                        >
                                                            {
                                                                session.employee_name
                                                            }
                                                        </p>

                                                        <p
                                                            style={{
                                                                fontSize: 11,
                                                                color:
                                                                    'var(--text-3)',
                                                                fontFamily:
                                                                    'var(--font-mono)',
                                                            }}
                                                        >
                                                            With{' '}
                                                            {
                                                                session.technician_name
                                                            }
                                                        </p>
                                                    </div>

                                                    <span
                                                        style={{
                                                            fontSize: 11,
                                                            color:
                                                                'var(--green)',
                                                            fontFamily:
                                                                'var(--font-mono)',
                                                            fontWeight:
                                                                600,
                                                        }}
                                                    >
                                                        ● active
                                                    </span>
                                                </div>
                                            )
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* History */}
                            <div
                                className="card"
                                style={{
                                    overflow:
                                        'hidden',
                                    alignSelf:
                                        'start',
                                }}
                            >
                                <div
                                    style={{
                                        padding:
                                            '12px 14px',
                                        borderBottom:
                                            '1px solid var(--border)',
                                    }}
                                >
                                    <p
                                        style={{
                                            fontSize: 13,
                                            fontWeight:
                                                600,
                                        }}
                                    >
                                        Recent sessions
                                    </p>
                                </div>

                                {history.length ===
                                0 ? (
                                    <div
                                        style={{
                                            padding:
                                                24,
                                            textAlign:
                                                'center',
                                        }}
                                    >
                                        <p
                                            style={{
                                                fontSize: 12,
                                                color:
                                                    'var(--text-3)',
                                            }}
                                        >
                                            No history yet
                                        </p>
                                    </div>
                                ) : (
                                    history.map(
                                        (session) => (
                                            <div
                                                key={
                                                    session.session_id
                                                }
                                                style={{
                                                    padding:
                                                        '10px 14px',
                                                    borderBottom:
                                                        '1px solid var(--border)',
                                                }}
                                            >
                                                <p
                                                    style={{
                                                        fontSize: 12.5,
                                                        fontWeight:
                                                            500,
                                                        marginBottom:
                                                            2,
                                                    }}
                                                >
                                                    {
                                                        session.employee_name
                                                    }
                                                </p>

                                                <p
                                                    style={{
                                                        fontSize: 11,
                                                        color:
                                                            'var(--text-3)',
                                                        fontFamily:
                                                            'var(--font-mono)',
                                                    }}
                                                >
                                                    {Math.floor(
                                                        (session.duration_seconds ||
                                                            0) /
                                                            60
                                                    )}
                                                    m ·{' '}
                                                    {session.ended_at
                                                        ? new Date(
                                                              session.ended_at
                                                          ).toLocaleDateString()
                                                        : 'Unknown'}
                                                </p>

                                                {session.ticket_number && (
                                                    <p
                                                        style={{
                                                            fontSize: 10,
                                                            color:
                                                                'var(--amber)',
                                                            fontFamily:
                                                                'var(--font-mono)',
                                                        }}
                                                    >
                                                        {
                                                            session.ticket_number
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                        )
                                    )
                                )}
                            </div>
                        </div>
                    )}

                    {/* CONNECTING */}
                    {status === 'connecting' && (
                        <div
                            style={{
                                maxWidth: 480,
                                margin: '50px auto',
                                textAlign: 'center',
                            }}
                        >
                            <div
                                className="card"
                                style={{
                                    padding:
                                        '40px 28px',
                                }}
                            >
                                <Spinner
                                    size={36}
                                    color="var(--amber)"
                                />

                                <p
                                    style={{
                                        fontSize: 15,
                                        fontWeight:
                                            600,
                                        marginTop: 20,
                                        marginBottom: 8,
                                    }}
                                >
                                    Waiting for screen
                                    share…
                                </p>

                                <p
                                    style={{
                                        fontSize: 13,
                                        color:
                                            'var(--text-3)',
                                    }}
                                >
                                    Session accepted.
                                    The employee needs
                                    to approve the
                                    screen sharing
                                    prompt in their
                                    browser.
                                </p>

                                <button
                                    onClick={
                                        cleanup
                                    }
                                    className="btn btn-ghost btn-sm"
                                    style={{
                                        marginTop: 20,
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    {/* ACTIVE */}
                    {status === 'active' && (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns:
                                    '1fr 300px',
                                gap: 16,
                                height:
                                    'calc(100vh - 140px)',
                                minHeight: 500,
                            }}
                        >
                            {/* SCREEN */}
                            <div
                                style={{
                                    display:
                                        'flex',
                                    flexDirection:
                                        'column',
                                    gap: 12,
                                    minWidth: 0,
                                }}
                            >
                                {/* Controls */}
                                <div
                                    className="card-accent accent-green"
                                    style={{
                                        padding:
                                            '12px 16px',
                                        display:
                                            'flex',
                                        justifyContent:
                                            'space-between',
                                        alignItems:
                                            'center',
                                    }}
                                >
                                    <p
                                        style={{
                                            fontSize: 13,
                                            fontWeight:
                                                600,
                                        }}
                                    >
                                        Viewing:{' '}
                                        {
                                            activeSession?.employee_name
                                        }

                                        {activeSession?.ticket_number && (
                                            <span
                                                style={{
                                                    fontFamily:
                                                        'var(--font-mono)',
                                                    color:
                                                        'var(--amber)',
                                                    marginLeft:
                                                        8,
                                                    fontSize: 11,
                                                }}
                                            >
                                                {
                                                    activeSession.ticket_number
                                                }
                                            </span>
                                        )}
                                    </p>

                                    <div
                                        style={{
                                            display:
                                                'flex',
                                            gap: 8,
                                        }}
                                    >
                                        {!controlEnabled && (
                                            <button
                                                onClick={
                                                    requestControl
                                                }
                                                className="btn btn-ghost btn-sm"
                                            >
                                                🖱️ Request
                                                control
                                            </button>
                                        )}

                                        {controlEnabled && (
                                            <span
                                                style={{
                                                    fontSize: 12,
                                                    color:
                                                        'var(--amber)',
                                                    fontWeight:
                                                        600,
                                                    fontFamily:
                                                        'var(--font-mono)',
                                                }}
                                            >
                                                ● Control
                                                active
                                            </span>
                                        )}

                                        <button
                                            onClick={
                                                endSession
                                            }
                                            className="btn btn-danger btn-sm"
                                        >
                                            End
                                        </button>
                                    </div>
                                </div>

                                {/* Remote screen */}
                                <div
                                    ref={
                                        overlayRef
                                    }
                                    tabIndex={0}
                                    style={{
                                        flex: 1,
                                        background:
                                            'var(--black)',
                                        borderRadius:
                                            'var(--r-lg)',
                                        overflow:
                                            'hidden',
                                        position:
                                            'relative',
                                        cursor:
                                            controlEnabled
                                                ? 'crosshair'
                                                : 'default',
                                        outline:
                                            'none',
                                    }}
                                    onMouseMove={
                                        handleOverlayMouse
                                    }
                                    onClick={
                                        handleOverlayMouse
                                    }
                                    onContextMenu={(
                                        event
                                    ) => {
                                        event.preventDefault();
                                        handleOverlayMouse(
                                            event
                                        );
                                    }}
                                    onWheel={
                                        handleOverlayScroll
                                    }
                                    onKeyDown={
                                        handleOverlayKey
                                    }
                                    onKeyUp={
                                        handleOverlayKey
                                    }
                                >
                                    <video
                                        ref={
                                            remoteVideoRef
                                        }
                                        autoPlay
                                        playsInline
                                        muted
                                        controls={false}
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            objectFit:
                                                'contain',
                                            display:
                                                'block',
                                            background:
                                                '#000',
                                        }}
                                    />

                                    <div
                                        style={{
                                            position:
                                                'absolute',
                                            inset: 0,
                                            display:
                                                'flex',
                                            alignItems:
                                                'center',
                                            justifyContent:
                                                'center',
                                            flexDirection:
                                                'column',
                                            gap: 10,
                                            pointerEvents:
                                                'none',
                                        }}
                                    >
                                        <p
                                            style={{
                                                color:
                                                    'rgba(255,255,255,0.5)',
                                                fontSize: 13,
                                            }}
                                        >
                                            Screen
                                            stream
                                            will appear
                                            here
                                        </p>
                                    </div>

                                    {controlEnabled && (
                                        <div
                                            style={{
                                                position:
                                                    'absolute',
                                                top: 10,
                                                left: 10,
                                                background:
                                                    'rgba(245,158,11,0.9)',
                                                padding:
                                                    '4px 10px',
                                                borderRadius:
                                                    4,
                                                fontSize: 11,
                                                fontWeight:
                                                    700,
                                                color:
                                                    '#000',
                                                fontFamily:
                                                    'var(--font-mono)',
                                                pointerEvents:
                                                    'none',
                                            }}
                                        >
                                            CONTROL ACTIVE
                                            — click &
                                            type to
                                            interact
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* CHAT */}
                            <div
                                className="card"
                                style={{
                                    display:
                                        'flex',
                                    flexDirection:
                                        'column',
                                    overflow:
                                        'hidden',
                                    minHeight: 0,
                                }}
                            >
                                <div
                                    style={{
                                        padding:
                                            '12px 14px',
                                        borderBottom:
                                            '1px solid var(--border)',
                                    }}
                                >
                                    <p
                                        style={{
                                            fontSize: 13,
                                            fontWeight:
                                                600,
                                        }}
                                    >
                                        Session chat
                                    </p>
                                </div>

                                <div
                                    style={{
                                        flex: 1,
                                        overflowY:
                                            'auto',
                                        padding:
                                            '10px 12px',
                                        display:
                                            'flex',
                                        flexDirection:
                                            'column',
                                        gap: 8,
                                        background:
                                            'var(--surface)',
                                    }}
                                >
                                    {messages.length ===
                                        0 && (
                                        <p
                                            style={{
                                                fontSize: 12,
                                                color:
                                                    'var(--text-3)',
                                                textAlign:
                                                    'center',
                                                marginTop: 20,
                                            }}
                                        >
                                            No messages
                                            yet
                                        </p>
                                    )}

                                    {messages.map(
                                        (
                                            message,
                                            index
                                        ) => (
                                            <div
                                                key={
                                                    index
                                                }
                                                style={{
                                                    display:
                                                        'flex',
                                                    flexDirection:
                                                        'column',
                                                    alignItems:
                                                        message.self
                                                            ? 'flex-end'
                                                            : 'flex-start',
                                                }}
                                            >
                                                <p
                                                    style={{
                                                        fontSize: 10,
                                                        color:
                                                            'var(--text-3)',
                                                        marginBottom:
                                                            3,
                                                        fontFamily:
                                                            'var(--font-mono)',
                                                    }}
                                                >
                                                    {
                                                        message.sender
                                                    }{' '}
                                                    ·{' '}
                                                    {
                                                        message.ts
                                                    }
                                                </p>

                                                <div
                                                    style={{
                                                        maxWidth:
                                                            '85%',
                                                        padding:
                                                            '8px 11px',
                                                        borderRadius:
                                                            'var(--r-sm)',
                                                        background:
                                                            message.self
                                                                ? 'var(--amber)'
                                                                : 'var(--card)',
                                                        color:
                                                            message.self
                                                                ? 'var(--black)'
                                                                : 'var(--text-1)',
                                                        fontSize: 13,
                                                        border:
                                                            message.self
                                                                ? 'none'
                                                                : '1px solid var(--border)',
                                                        wordBreak:
                                                            'break-word',
                                                    }}
                                                >
                                                    {
                                                        message.message
                                                    }
                                                </div>
                                            </div>
                                        )
                                    )}

                                    <div
                                        ref={
                                            chatBottomRef
                                        }
                                    />
                                </div>

                                <div
                                    style={{
                                        padding:
                                            '10px 12px',
                                        borderTop:
                                            '1px solid var(--border)',
                                        display:
                                            'flex',
                                        gap: 7,
                                    }}
                                >
                                    <input
                                        className="input-field"
                                        placeholder="Type a message…"
                                        value={
                                            chatInput
                                        }
                                        onChange={(
                                            event
                                        ) =>
                                            setChatInput(
                                                event
                                                    .target
                                                    .value
                                            )
                                        }
                                        onKeyDown={(
                                            event
                                        ) => {
                                            if (
                                                event.key ===
                                                'Enter'
                                            ) {
                                                sendChat();
                                            }
                                        }}
                                        style={{
                                            flex: 1,
                                            fontSize: 12,
                                        }}
                                    />

                                    <button
                                        onClick={
                                            sendChat
                                        }
                                        disabled={
                                            !chatInput.trim()
                                        }
                                        className="btn btn-amber btn-sm"
                                    >
                                        ↑
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}