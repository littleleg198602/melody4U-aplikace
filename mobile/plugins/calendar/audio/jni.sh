set -eu
bin=$PWD/android-ndk-r27b/toolchains/llvm/prebuilt/linux-x86_64/bin
for pair in arm64-v8a:aarch64-linux-android x86_64:x86_64-linux-android armeabi-v7a:armv7a-linux-androideabi x86:i686-linux-android; do
 abi=${pair%:*}; triple=${pair#*:}
 "$bin/${triple}24-clang" -shared -fPIC -O3 -Wl,-soname,libm4uaudio.so,-z,max-page-size=16384,--no-undefined -Ilame-3.100/include codec.c -Lbuilt/$abi -lmp3lame -o built/$abi/libm4uaudio.so
done
