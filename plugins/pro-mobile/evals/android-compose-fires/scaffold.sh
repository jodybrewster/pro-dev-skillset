set -e
mkdir -p app/src/main/java/example/larkspur/orders
cat > app/src/main/java/example/larkspur/orders/OrdersViewModel.kt <<'KT'
package example.larkspur.orders

import androidx.lifecycle.ViewModel
import java.net.URL

class OrdersViewModel : ViewModel() {
    var orders: List<String> = emptyList()

    fun load() {
        val json = URL("https://api.larkspur.example/orders").readText()
        orders = json.split(",")
    }
}
KT
cat > app/src/main/java/example/larkspur/orders/OrdersScreen.kt <<'KT'
package example.larkspur.orders

import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable

@Composable
fun OrdersScreen(vm: OrdersViewModel) {
    vm.load()
    LazyColumn {
        items(vm.orders) { Text(it) }
    }
}
KT
