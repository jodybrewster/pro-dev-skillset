set -e
mkdir -p Sources/Courier
cat > Sources/Courier/DeliveryRow.swift <<'SW'
import SwiftUI

struct DeliveryRow: View {
    let title: String
    var onCall: () -> Void
    var onNavigate: () -> Void
    var onDone: () -> Void

    var body: some View {
        HStack {
            Text(title)
            Spacer()
            Button(action: onCall) { Image(systemName: "phone") }
            Button(action: onNavigate) { Image(systemName: "location") }
            Button(action: onDone) { Image(systemName: "checkmark.circle") }
        }
        .font(.system(size: 14))
    }
}
SW
