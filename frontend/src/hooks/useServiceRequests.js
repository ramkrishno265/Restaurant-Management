import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocket } from '../context/SocketContext';
import API from '../services/api';
import { playBell } from '../utils/bellSound'; // ✅ নতুন: bell sound

/**
 * Admin-er live customer service request hook.
 * - Prothome PENDING request fetch kore
 * - Socket-e restaurant room-e join kore
 * - new_service_request / service_request_updated live shune
 * - Notun request ashle bell sound bajay (je page-e-i admin thakuk)
 * - Reconnect hole miss hoya request abar fetch kore
 */
const useServiceRequests = (restaurantId) => {
  const socket = useSocket();
  const [serviceRequests, setServiceRequests] = useState([]);

  // Je id gulo already dekha hoyeche (duplicate event-e bar bar bell na bajar jonno)
  const knownIdsRef = useRef(new Set());

  const fetchPending = useCallback(() => {
    if (!restaurantId) return;
    API.get('/service-requests', { params: { status: 'PENDING', restaurantId } })
      .then((res) => {
        const list = res.data?.data || [];
        list.forEach((r) => knownIdsRef.current.add(r.id));
        setServiceRequests(list);
      })
      .catch((err) => console.error('Fetch service requests error:', err));
  }, [restaurantId]);

  // প্রথমবার লোড
  useEffect(() => {
    fetchPending();
  }, [fetchPending]);

  useEffect(() => {
    if (!socket || !restaurantId) return undefined;

    const joinAndSync = () => {
      socket.emit('join_admin', { restaurantId });
      fetchPending();
    };

    if (socket.connected) joinAndSync();
    socket.on('connect', joinAndSync);

    const onNew = (payload) => {
      if (
        payload?.restaurantId &&
        Number(payload.restaurantId) !== Number(restaurantId)
      ) {
        return;
      }
      if (payload?.status && payload.status !== 'PENDING') return;

      // already dekha request hole bell bajabe na
      const isFresh = !knownIdsRef.current.has(payload.id);
      knownIdsRef.current.add(payload.id);

      setServiceRequests((prev) =>
        prev.some((r) => r.id === payload.id) ? prev : [payload, ...prev]
      );

      if (isFresh) playBell(); // 🔔
    };

    const onUpdated = (payload) => {
      if (payload?.status === 'RESOLVED') {
        setServiceRequests((prev) => prev.filter((r) => r.id !== payload.id));
      }
    };

    socket.on('new_service_request', onNew);
    socket.on('service_request_updated', onUpdated);

    return () => {
      socket.off('connect', joinAndSync);
      socket.off('new_service_request', onNew);
      socket.off('service_request_updated', onUpdated);
    };
  }, [socket, restaurantId, fetchPending]);

  return { serviceRequests, setServiceRequests, refetch: fetchPending };
};

export default useServiceRequests;