# Networking and private connectivity checks

Facts here were read on 2026-12-28 from the pages in [sources.md](sources.md).

## Topology

- Hub-spoke: a hub virtual network holds the firewall, gateways and shared DNS.
  Spokes peer to the hub.
  Check that spokes cannot reach each other unless the design says so. Check that peering settings (forwarded traffic, gateway transit) match the intent.
- Virtual WAN: check the hub routing intent and which connections are secured by the firewall.
- Address space: overlapping ranges between spokes or with on-premises block peering and VPN.
  Look for ranges that are too small to grow.
- Forced tunnelling: user-defined routes with a default route to the firewall are the usual egress control.
  A subnet with no route table beside others that have one is a gap.
- A network security group on every subnet except those that must not have one (gateway subnet, some delegated subnets).
  Look for any-any allow rules and for rules open to the internet on management ports.

## Private endpoints and DNS

The common failure: the private endpoint exists but name resolution still returns the public address, or returns nothing.

- A private endpoint needs a private DNS zone for the service (for example `privatelink.blob.core.windows.net` for blob storage and `privatelink.vaultcore.azure.net` for Key Vault), a record for the endpoint and a virtual network link from the zone to every network that must resolve it.
- In Bicep the record usually comes from a `privateDnsZoneGroups` child on the endpoint.
  In Terraform it is a `private_dns_zone_group` block on `azurerm_private_endpoint`.
  An endpoint with neither has no DNS record unless something else creates one.
  Find the other writer before reporting.
- A zone with no virtual network link to the hub or the spoke where the client runs resolves nothing for that client.
- When on-premises or a custom DNS server answers queries, a conditional forwarder to the Azure resolver is needed, or the hub needs a DNS private resolver.
  Check where the spokes point their DNS servers.
- Learn notes that a network linked to a private zone can fail to resolve the public address of a resource of that type that has no private endpoint, because the zone answers NXDOMAIN.
  The fix is a fallback to internet on the zone link.
  Check this when one account in the type has an endpoint and a sibling does not.
- The zone name differs per service and sometimes per region.
  Verify the zone name against the table in the source page before reporting a mismatch.
- Disabling public network access on the resource is the second half.
  An endpoint with `publicNetworkAccess` still enabled gives a private path and leaves the public one open.
  Pair the two in every finding.
- Approval: an endpoint to a resource in another tenant or subscription may be pending approval.
  Code that never checks the connection state is an unknown.

## Egress and firewall

- Outbound from spokes should pass a firewall or NAT gateway so the source address is stable and logged.
- Firewall rules: application and network rule collections named for a purpose, no broad `*` destinations without a comment, FQDN rules preferred over IP lists that go stale.
- Firewall diagnostic logs should flow to Log Analytics; see [operations-baseline.md](operations-baseline.md).
- Check DNS proxy on the firewall when FQDN rules in network rules are used.

## Ingress

- Public ingress through a single front door, application gateway or API gateway with a web application firewall, not through resources with public addresses.
- Look for storage, SQL, Key Vault and Service Bus with public access on and a firewall rule of `0.0.0.0/0` or a broad allow-Azure-services flag.

## Verification ideas

- A test VM or container in each spoke that resolves the private name and gets a private address.
- A query for the person to run: `nslookup <account>.blob.core.windows.net` from inside the spoke.
- A policy in audit mode flagging public network access on the resource type.
