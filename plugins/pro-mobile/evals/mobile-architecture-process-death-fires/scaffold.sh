set -e
mkdir -p app/src/main/java/example/hollin
cat > app/src/main/java/example/hollin/InspectionViewModel.kt <<'T'
package example.hollin

import androidx.lifecycle.ViewModel
import kotlinx.coroutines.flow.MutableStateFlow

class InspectionViewModel(private val repo: InspectionRepository) : ViewModel() {
    // Ten steps of answers, kept in memory until the final submit.
    val answers = MutableStateFlow<Map<Int, String>>(emptyMap())
    val currentStep = MutableStateFlow(0)

    fun answer(step: Int, value: String) {
        answers.value = answers.value + (step to value)
    }

    suspend fun submit() {
        repo.save(answers.value)
    }
}
T
cat > app/src/main/java/example/hollin/InspectionScreen.kt <<'T'
package example.hollin

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.lifecycle.viewmodel.compose.viewModel

@Composable
fun InspectionScreen(vm: InspectionViewModel = viewModel()) {
    val step = vm.currentStep.collectAsState().value
    // ... renders step form, camera button launches the system camera app
}
T
