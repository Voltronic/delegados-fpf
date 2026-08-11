package pt.fpf.delegado;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {

    private ValueCallback<Uri[]> escolhaFicheiroCallback;
    private ActivityResultLauncher<Intent> escolhaFicheiroLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(EmailPlugin.class);
        SplashScreen.installSplashScreen(this);

        escolhaFicheiroLauncher = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), (result) -> {
            if (escolhaFicheiroCallback == null) return;
            Uri[] resultado = null;
            Intent dados = result.getData();
            if (result.getResultCode() == Activity.RESULT_OK && dados != null) {
                if (dados.getClipData() != null) {
                    int numFicheiros = dados.getClipData().getItemCount();
                    resultado = new Uri[numFicheiros];
                    for (int i = 0; i < numFicheiros; i++) {
                        resultado[i] = dados.getClipData().getItemAt(i).getUri();
                    }
                } else if (dados.getData() != null) {
                    resultado = new Uri[] { dados.getData() };
                }
            }
            escolhaFicheiroCallback.onReceiveValue(resultado);
            escolhaFicheiroCallback = null;
        });

        super.onCreate(savedInstanceState);

        // Substitui o WebChromeClient por omissão só para forçar sempre o seletor de ficheiros do
        // sistema (via Intent.createChooser) em vez de deixar o Android resolver a intent
        // implicitamente — sem isto, se o telemóvel tiver alguma app (ex.: Quick Share) marcada
        // como predefinida para "receber conteúdo", o botão "Escolher..." abre-a diretamente em
        // vez de mostrar a lista de apps disponíveis para escolher um ficheiro do dispositivo.
        // Captura de câmara/vídeo continua a passar para o comportamento original do Capacitor.
        getBridge()
            .getWebView()
            .setWebChromeClient(
                new BridgeWebChromeClient(getBridge()) {
                    @Override
                    public boolean onShowFileChooser(
                        WebView webView,
                        ValueCallback<Uri[]> filePathCallback,
                        FileChooserParams fileChooserParams
                    ) {
                        if (fileChooserParams.isCaptureEnabled()) {
                            return super.onShowFileChooser(webView, filePathCallback, fileChooserParams);
                        }

                        escolhaFicheiroCallback = filePathCallback;
                        Intent intent = fileChooserParams.createIntent();
                        if (fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                        }
                        try {
                            escolhaFicheiroLauncher.launch(Intent.createChooser(intent, "Escolher ficheiro"));
                        } catch (Exception e) {
                            escolhaFicheiroCallback = null;
                            filePathCallback.onReceiveValue(null);
                        }
                        return true;
                    }
                }
            );
    }
}
