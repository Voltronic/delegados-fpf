package pt.fpf.delegado;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.DocumentsContract;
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

        // Substitui o WebChromeClient por omissão para escolher ficheiros sempre através do
        // seletor de documentos do sistema (Storage Access Framework, ACTION_OPEN_DOCUMENT) em vez
        // do ACTION_GET_CONTENT que o Capacitor usa por omissão — o GET_CONTENT resolve para
        // QUALQUER app instalada capaz de "fornecer conteúdo" (Quick Share/Nearby Share inclui-se
        // nisso nalguns telemóveis) e, mesmo envolvido em Intent.createChooser, continuava a abrir
        // essa app diretamente em vez de mostrar a lista de ficheiros. O OPEN_DOCUMENT é resolvido
        // pelo picker de ficheiros do próprio sistema (com "Recentes"/"Transferências"/Drive, etc.
        // como fontes internas), nunca por apps de partilha, porque essas não implementam
        // `DocumentsProvider`. Ainda assim, o próprio seletor do sistema lembra-se da última pasta
        // usada por esta app (por omissão do Android, não nosso código) — se a última vez calhou
        // de ser a pasta onde o Quick Share guarda ficheiros recebidos, volta lá sempre. Por isso
        // fixamos sempre a pasta inicial em "Transferências" (`EXTRA_INITIAL_URI`), a mais comum
        // para PDFs recebidos por email/WhatsApp/etc., em vez de deixar o Android escolher.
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

                        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        String[] tiposAceites = fileChooserParams.getAcceptTypes();
                        intent.setType(tiposAceites.length == 1 && tiposAceites[0].contains("/") ? tiposAceites[0] : "*/*");
                        if (fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                        }
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            intent.putExtra(
                                DocumentsContract.EXTRA_INITIAL_URI,
                                DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Download")
                            );
                        }

                        escolhaFicheiroCallback = filePathCallback;
                        try {
                            escolhaFicheiroLauncher.launch(intent);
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
