#!/bin/bash
set -eu
top=$PWD
bin=$top/android-ndk-r27b/toolchains/llvm/prebuilt/linux-x86_64/bin
export PATH="$bin:$PATH"
mkdir -p built
for pair in arm64-v8a:aarch64-linux-android x86_64:x86_64-linux-android armeabi-v7a:armv7a-linux-androideabi x86:i686-linux-android; do
 abi=${pair%:*}; triple=${pair#*:}; cc=${triple}24-clang
 (
 mkdir -p "$top/built/$abi" "$top/cache/$abi"
 cd "$top/cache/$abi"
 CC="$cc" AR=llvm-ar RANLIB=llvm-ranlib NM=llvm-nm STRIP=llvm-strip CFLAGS="-O3 -fPIC" "$top/lame-3.100/configure" --host="$triple" --disable-frontend --disable-decoder --disable-asm --disable-shared --enable-static --disable-gtktest --disable-nasm >configure.txt 2>&1
 make -C libmp3lame -j2 >make.txt 2>&1
 $cc -O3 -fPIC -shared -Wl,-soname,libmp3lame.so,-z,max-page-size=16384,--whole-archive libmp3lame/.libs/libmp3lame.a -Wl,--no-whole-archive -lm -o "$top/built/$abi/libmp3lame.so"
 llvm-strip --strip-unneeded "$top/built/$abi/libmp3lame.so"
 ) &
done
wait
ls -lh built/*/*
