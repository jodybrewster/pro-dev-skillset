set -e
cat > deadlock.xml <<'XML'
<deadlock>
 <victim-list><victimProcess id="processA1"/></victim-list>
 <process-list>
  <process id="processA1" waitresource="KEY: 9:72057594045136896 (c0ffee01)" waittime="3877" isolationlevel="read committed (2)" clientapp="dispatch-api">
   <executionStack><frame procname="Brightwell.dbo.AssignDriver" line="22">UPDATE dbo.Dispatches SET DriverId = @DriverId WHERE DispatchId = @DispatchId</frame></executionStack>
  </process>
  <process id="processB2" waitresource="KEY: 9:72057594045071360 (c0ffee02)" waittime="3790" isolationlevel="read committed (2)" clientapp="booking-worker">
   <executionStack><frame procname="Brightwell.dbo.ConfirmBooking" line="17">UPDATE dbo.Reservations SET State = 'confirmed' WHERE ReservationId = @ReservationId</frame></executionStack>
  </process>
 </process-list>
 <resource-list>
  <keylock objectname="Brightwell.dbo.Reservations" indexname="PK_Reservations" mode="X">
   <owner-list><owner id="processA1" mode="X"/></owner-list>
   <waiter-list><waiter id="processB2" mode="U" requestType="wait"/></waiter-list>
  </keylock>
  <keylock objectname="Brightwell.dbo.Dispatches" indexname="PK_Dispatches" mode="X">
   <owner-list><owner id="processB2" mode="X"/></owner-list>
   <waiter-list><waiter id="processA1" mode="U" requestType="wait"/></waiter-list>
  </keylock>
 </resource-list>
</deadlock>
XML
cat > procs-notes.md <<'MD'
AssignDriver updates Reservations first (line 9) then Dispatches (line 22). ConfirmBooking updates Dispatches first (line 11) then Reservations (line 17). Both run at read committed.
MD
